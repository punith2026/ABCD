import { Module } from '@nestjs/common';
import { S3Module } from '../s3/s3.module';
import { TbUploadController } from './tb-upload.controller';
import { TbUploadService } from './tb-upload.service';
import { TbProcessorService } from './tb-processor.service';

@Module({
  imports: [S3Module],
  controllers: [TbUploadController],
  providers: [TbUploadService, TbProcessorService],
  exports: [TbUploadService], // exported so SqsModule can inject it
})
export class TbUploadModule {}