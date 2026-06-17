import { Module } from '@nestjs/common';
import { SqsConsumer } from './sqs.consumer';
import { TbUploadModule } from '../tb-upload/tb-upload.module';

@Module({
  imports: [TbUploadModule],
  providers: [SqsConsumer],
})
export class SqsModule {}