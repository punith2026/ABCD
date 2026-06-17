import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { TbUploadService } from './tb-upload.service';
import { CreateUploadDto } from './dto/create-upload.dto';
import { SelectHeaderRowDto } from './dto/select-header-row.dto';
import { SubmitMappingDto } from './dto/submit-mapping.dto';

@Controller('tb-upload')
export class TbUploadController {
  constructor(private readonly svc: TbUploadService) {}

  /**
   * POST /tb-upload
   * Creates DB record + returns presigned S3 PUT URL.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  initiateUpload(@Body() dto: CreateUploadDto) {
    return this.svc.initiateUpload(dto);
  }

  /**
   * GET /tb-upload/:id
   * Polling endpoint. Returns status + contextual payload per state.
   */
  @Get(':id')
  getStatus(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.getUploadStatus(id);
  }

  /**
   * POST /tb-upload/:id/header-row
   * User submits selected header row number.
   * Returns extracted column names for mapping UI.
   */
  @Post(':id/header-row')
  selectHeaderRow(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SelectHeaderRowDto,
  ) {
    return this.svc.selectHeaderRow(id, dto);
  }

  /**
   * POST /tb-upload/:id/mapping
   * User submits { mapping: { accountCode, accountName, debit, credit } }.
   * Returns { status: IMPORTING } or { status: MAPPING_ERROR, errors[] }.
   */
  @Post(':id/mapping')
  submitMapping(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitMappingDto,
  ) {
    return this.svc.submitMapping(id, dto);
  }
}