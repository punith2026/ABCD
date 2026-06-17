import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UploadStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { ColumnMapping, TbProcessorService } from './tb-processor.service';
import { assertValidTransition } from './tb-upload.state-machine';
import { CreateUploadDto } from './dto/create-upload.dto';
import { SelectHeaderRowDto } from './dto/select-header-row.dto';
import { SubmitMappingDto } from './dto/submit-mapping.dto';

@Injectable()
export class TbUploadService {
  private readonly logger = new Logger(TbUploadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly processor: TbProcessorService,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────────
  // STEP 1 — Frontend calls POST /tb-upload
  // Returns presigned PUT URL + uploadId. Frontend uploads file directly to S3.
  // ─────────────────────────────────────────────────────────────────────────────

  async initiateUpload(dto: CreateUploadDto) {
    const uploadId = uuidv4();
    const companyId = dto.companyId ?? uuidv4(); // TODO multi-tenant support
    const s3Key = `raw/trial-balance/${companyId}/${uploadId}/${dto.fileName}`;

    const presignedUrl = await this.s3.generatePresignedPutUrl(s3Key, dto.mimeType);

    await this.prisma.trialBalanceUpload.create({
      data: {
        id: uploadId,
        companyId,
        fileName: dto.fileName,
        s3Key,
        status: UploadStatus.UPLOADED,
      },
    });

    this.logger.log(`Upload initiated: ${uploadId}`);

    return {
      uploadId,
      presignedUrl,   // Frontend PUTs to this URL directly — never touches our server
      s3Key,          // Optional: useful for frontend debugging
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STEP 2 — SQS consumer calls this after S3 event arrives
  // Downloads file, extracts preview rows, transitions → AWAITING_HEADER_ROW
  // ─────────────────────────────────────────────────────────────────────────────

  async processUploadedFile(s3Key: string): Promise<void> {
    const upload = await this.prisma.trialBalanceUpload.findUnique({ where: { s3Key } });

    if (!upload) {
      this.logger.warn(`No record for s3Key: ${s3Key} — possible duplicate event`);
      return;
    }

    // Idempotency guard: if already past UPLOADED, someone already processed this
    if (upload.status !== UploadStatus.UPLOADED) {
      this.logger.warn(`Upload ${upload.id} already in ${upload.status}, skipping`);
      return;
    }

    // UPLOADED → PROCESSING
    await this.transition(upload.id, upload.status, UploadStatus.PROCESSING);

    try {
      const buffer = await this.s3.downloadToBuffer(s3Key);
      const previewRows = this.processor.extractPreviewRows(buffer);

      // PROCESSING → AWAITING_HEADER_ROW
      await this.prisma.trialBalanceUpload.update({
        where: { id: upload.id },
        data: {
          status: UploadStatus.AWAITING_HEADER_ROW,
          previewRows: previewRows as any,
        },
      });

      this.logger.log(`Upload ${upload.id}: ${previewRows.length} preview rows stored`);
    } catch (err) {
      this.logger.error(`File processing failed for ${upload.id}`, err);
      await this.fail(upload.id, `File processing failed: ${(err as Error).message}`);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STEP 3 — Frontend polls GET /tb-upload/:id
  // Returns status + contextual payload so frontend knows what to render next
  // ─────────────────────────────────────────────────────────────────────────────

  async getUploadStatus(id: string) {
    const upload = await this.findOrThrow(id);

    const base = {
      id: upload.id,
      fileName: upload.fileName,
      status: upload.status,
      createdAt: upload.createdAt,
      updatedAt: upload.updatedAt,
    };

    switch (upload.status) {
      case UploadStatus.AWAITING_HEADER_ROW:
        return { ...base, previewRows: upload.previewRows };

      case UploadStatus.AWAITING_MAPPING:
        return {
          ...base,
          headerRowNumber: upload.headerRowNumber,
          headers: upload.extractedHeaders, // cached — no S3 call needed
        };

      case UploadStatus.MAPPING_ERROR:
        return {
          ...base,
          headerRowNumber: upload.headerRowNumber,
          headers: upload.extractedHeaders,
          mappingErrors: upload.mappingErrors,
        };

      case UploadStatus.FAILED:
        return { ...base, errorMessage: upload.errorMessage };

      default:
        return base; // UPLOADED, PROCESSING, IMPORTING, COMPLETED
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STEP 4 — Frontend calls POST /tb-upload/:id/header-row
  // Downloads file once to extract real headers from that row, caches them.
  // Allows re-selection: user can come back from AWAITING_MAPPING too.
  // ─────────────────────────────────────────────────────────────────────────────

  async selectHeaderRow(id: string, dto: SelectHeaderRowDto) {
    const upload = await this.findOrThrow(id);

    const allowedStatuses :  UploadStatus[] = [
      UploadStatus.AWAITING_HEADER_ROW,
      UploadStatus.AWAITING_MAPPING,   // allow going back to change header row
      UploadStatus.MAPPING_ERROR,      // allow going back after a mapping failure
    ];

    if (!allowedStatuses.includes(upload.status)) {
      throw new BadRequestException(
        `Cannot select header row when status is ${upload.status}`,
      );
    }

    const buffer = await this.s3.downloadToBuffer(upload.s3Key);

    let headers: string[];
    try {
      headers = this.processor.extractHeadersFromRow(buffer, dto.headerRowNumber);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    // Cache headers in DB — submitMapping uses this and won't re-download
    await this.prisma.trialBalanceUpload.update({
      where: { id },
      data: {
        headerRowNumber: dto.headerRowNumber,
        extractedHeaders: headers,
        status: UploadStatus.AWAITING_MAPPING,
        mappingErrors: Prisma.DbNull, // clear previous errors if user re-selects
      },
    });

    return { headerRowNumber: dto.headerRowNumber, headers };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STEP 5 — Frontend calls POST /tb-upload/:id/mapping
  // Validates mapping against cached headers (no S3 call).
  // On success → IMPORTING (async), returns immediately.
  // On failure → MAPPING_ERROR with user-readable error list.
  // ─────────────────────────────────────────────────────────────────────────────

  async submitMapping(id: string, dto: SubmitMappingDto) {
    const upload = await this.findOrThrow(id);

    const allowedStatuses :  UploadStatus[] = [
      UploadStatus.AWAITING_MAPPING,
      UploadStatus.MAPPING_ERROR,
    ];

    if (!allowedStatuses.includes(upload.status)) {
      throw new BadRequestException(
        `Cannot submit mapping when status is ${upload.status}`,
      );
    }

    if (!upload.headerRowNumber || !upload.extractedHeaders) {
      throw new BadRequestException('Select a header row before submitting mapping');
    }

    const storedHeaders = upload.extractedHeaders as string[];
    const errors = this.processor.validateMapping(storedHeaders, dto.mapping);

    if (errors.length) {
      await this.prisma.trialBalanceUpload.update({
        where: { id },
        data: {
          status: UploadStatus.MAPPING_ERROR,
          mappingErrors: errors,
          columnMapping: dto.mapping as any,
        },
      });
      // Return 200 (not 4xx) — this is a user-correctable state, not a bad request
      return { status: UploadStatus.MAPPING_ERROR, errors };
    }

    // Mapping valid → persist and kick off async import
    await this.prisma.trialBalanceUpload.update({
      where: { id },
      data: {
        status: UploadStatus.IMPORTING,
        columnMapping: dto.mapping as any,
        mappingErrors: Prisma.DbNull, // clear previous errors if user re-submits
      },
    });

    // Fire-and-forget: frontend continues polling for COMPLETED / FAILED
    this.runImport(
      upload.id,
      upload.companyId,
      upload.s3Key,
      upload.headerRowNumber,
      dto.mapping,
    ).catch((err) => this.logger.error(`Import task failed for ${id}`, err));

    return { status: UploadStatus.IMPORTING };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STEP 6 — Background import (fire-and-forget from submitMapping)
  // Downloads S3 file, parses all data rows, bulk-inserts in a transaction.
  // ─────────────────────────────────────────────────────────────────────────────

  private async runImport(
    uploadId: string,
    companyId: string,
    s3Key: string,
    headerRowNumber: number,
    mapping: ColumnMapping,
  ): Promise<void> {
    try {
      const buffer = await this.s3.downloadToBuffer(s3Key);
      const entries = this.processor.importEntries(buffer, headerRowNumber, mapping);

      await this.prisma.$transaction([
        // Idempotent: delete any entries from a previous import attempt
        this.prisma.trialBalanceEntry.deleteMany({ where: { uploadId } }),

        this.prisma.trialBalanceEntry.createMany({
          data: entries.map((e) => ({
            uploadId,
            companyId,
            accountCode: e.accountCode,
            accountName: e.accountName,
            debit: e.debit,
            credit: e.credit,
            rowNumber: e.rowNumber,
          })),
        }),

        this.prisma.trialBalanceUpload.update({
          where: { id: uploadId },
          data: { status: UploadStatus.COMPLETED },
        }),
      ]);

      this.logger.log(`Upload ${uploadId} COMPLETED — ${entries.length} entries imported`);
    } catch (err) {
      this.logger.error(`Import failed for ${uploadId}`, err);
      await this.fail(uploadId, `Import failed: ${(err as Error).message}`);
    }
  }

  // ─── Shared helpers ───────────────────────────────────────────────────────────

  private async findOrThrow(id: string) {
    const upload = await this.prisma.trialBalanceUpload.findUnique({ where: { id } });
    if (!upload) throw new NotFoundException(`Upload ${id} not found`);
    return upload;
  }

  private async transition(id: string, from: UploadStatus, to: UploadStatus) {
    assertValidTransition(from, to);
    return this.prisma.trialBalanceUpload.update({
      where: { id },
      data: { status: to },
    });
  }

  private async fail(id: string, errorMessage: string) {
    await this.prisma.trialBalanceUpload.update({
      where: { id },
      data: { status: UploadStatus.FAILED, errorMessage },
    });
  }
}