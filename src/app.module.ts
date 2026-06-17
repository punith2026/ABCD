import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { S3Module } from './s3/s3.module';
import { SqsModule } from './sqs/sqs.module';
import { TbUploadModule } from './tb-upload/tb-upload.module';
import { RolesModule } from './roles/roles.module';
import { ReportingConfigModule } from './reporting-config/reporting-config.module';
import { EntitiesModule } from './entity/entities.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    S3Module,
    SqsModule,
    TbUploadModule,
    EntitiesModule,
    ReportingConfigModule,
    RolesModule,
  ],
})
export class AppModule {}