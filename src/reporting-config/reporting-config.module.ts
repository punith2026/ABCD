// src/reporting-config/reporting-config.module.ts
import { Module } from '@nestjs/common';
import { ReportingConfigService } from './reporting-config.service';
import { ReportingConfigController } from './reporting-config.controller';

@Module({
  controllers: [ReportingConfigController],
  providers: [ReportingConfigService],
})
export class ReportingConfigModule {}