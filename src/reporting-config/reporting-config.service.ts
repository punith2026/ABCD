import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertReportingConfigDto } from './dto/upsert-reporting-config.dto';

@Injectable()
export class ReportingConfigService {
  constructor(private readonly prisma: PrismaService) {}

  // POST /entities/:entityId/reporting-config
  // Uses upsert — safe to call on Step 2 of the wizard AND for later edits
  async upsert(entityId: string, dto: UpsertReportingConfigDto) {
    // Guard: entity must exist first (user completes Step 1 before Step 2)
    const entity = await this.prisma.entity.findUnique({
      where: { id: entityId },
    });
    if (!entity) {
      throw new NotFoundException(`Entity "${entityId}" not found`);
    }

    return this.prisma.reportingConfig.upsert({
      where: { entityId },
      create: {
        entityId,
        reportingStandards:   dto.reportingStandards,
        baseCurrency:         dto.baseCurrency,
        financialYearStart:   dto.financialYearStart,
        reportDenomination:   dto.reportDenomination,
        statutoryAuditorFirm: dto.statutoryAuditorFirm,
      },
      update: {
        reportingStandards:   dto.reportingStandards,
        baseCurrency:         dto.baseCurrency,
        financialYearStart:   dto.financialYearStart,
        reportDenomination:   dto.reportDenomination,
        statutoryAuditorFirm: dto.statutoryAuditorFirm,
      },
    });
  }

  // GET /entities/:entityId/reporting-config
  async findByEntity(entityId: string) {
    const config = await this.prisma.reportingConfig.findUnique({
      where: { entityId },
      include: { entity: { select: { id: true, legalEntityName: true } } },
    });
    if (!config) {
      throw new NotFoundException(
        `Reporting config for entity "${entityId}" not found`,
      );
    }
    return config;
  }
}