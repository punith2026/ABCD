import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { ReportingConfigService } from './reporting-config.service';
import { UpsertReportingConfigDto } from './dto/upsert-reporting-config.dto';

@Controller('entities/:entityId/reporting-config')
export class ReportingConfigController {
  constructor(private readonly service: ReportingConfigService) {}

  /**
   * POST /entities/:entityId/reporting-config
   * Step 2: Save (or update) reporting configuration for an entity.
   * Safe to call multiple times — uses upsert internally.
   */
  @Post()
  upsert(
    @Param('entityId') entityId: string,
    @Body() dto: UpsertReportingConfigDto,
  ) {
    return this.service.upsert(entityId, dto);
  }

  /** GET /entities/:entityId/reporting-config */
  @Get()
  findByEntity(@Param('entityId') entityId: string) {
    return this.service.findByEntity(entityId);
  }
}