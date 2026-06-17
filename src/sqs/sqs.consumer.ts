import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteMessageCommand,
  Message,
  ReceiveMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';
import { TbUploadService } from '../tb-upload/tb-upload.service';

// Shape of an S3 event notification record
interface S3EventRecord {
  eventName?: string;
  s3: { bucket: { name: string }; object: { key: string } };
}
interface S3Event { Records: S3EventRecord[] }

@Injectable()
export class SqsConsumer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly client: SQSClient;
  private readonly queueUrl: string;
  private readonly logger = new Logger(SqsConsumer.name);
  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly tbUploadService: TbUploadService,
  ) {
    this.client = new SQSClient({
      region: config.getOrThrow('AWS_REGION'),
    });
    this.queueUrl = config.getOrThrow('SQS_QUEUE_URL');
  }

  onApplicationBootstrap() {
    this.running = true;
    this.logger.log('SQS consumer started');
    void this.poll();
  }

  onApplicationShutdown() {
    this.running = false;
    this.logger.log('SQS consumer stopping');
  }

  // ─── Long-poll loop ───────────────────────────────────────────────────────────

  private async poll(): Promise<void> {
    while (this.running) {
      try {
        const result = await this.client.send(
          new ReceiveMessageCommand({
            QueueUrl: this.queueUrl,
            MaxNumberOfMessages: 5,
            WaitTimeSeconds: 20,      // long polling — reduces empty responses
            VisibilityTimeout: 120,   // 2 min to process before message reappears
          }),
        );

        const messages = result.Messages ?? [];
        if (messages.length) {
          // Process in parallel; allSettled so one failure doesn't block others
          await Promise.allSettled(messages.map((m) => this.handle(m)));
        }
      } catch (err) {
        this.logger.error('SQS poll error', err);
        // Back off briefly on unexpected errors to avoid hammering the queue
        await this.sleep(5_000);
      }
    }
  }

  // ─── Message handler ──────────────────────────────────────────────────────────

  private async handle(message: Message): Promise<void> {
    try {
      const body = JSON.parse(message.Body ?? '{}');

      // SQS may wrap SNS notifications which double-encode the S3 event
      const event: S3Event =
        typeof body.Message === 'string' ? JSON.parse(body.Message) : body;

      if (!event?.Records?.length) {
        // S3 sends a test event on bucket notification setup — safe to delete
        this.logger.debug(`No Records in message ${message.MessageId}, discarding`);
        await this.delete(message.ReceiptHandle!);
        return;
      }

      for (const record of event.Records) {
        // S3 URL-encodes the key (spaces → +, special chars → %XX)
        const s3Key = decodeURIComponent(
          record.s3.object.key.replace(/\+/g, ' '),
        );

        // Only process PutObject events (ignore Delete, etc.)
        if (record.eventName && !record.eventName.startsWith('ObjectCreated')) {
          this.logger.debug(`Skipping event ${record.eventName} for ${s3Key}`);
          continue;
        }

        this.logger.log(`Processing S3 upload: ${s3Key}`);
        await this.tbUploadService.processUploadedFile(s3Key);
      }

      await this.delete(message.ReceiptHandle!);
    } catch (err) {
      // Don't delete: message will reappear after VisibilityTimeout for retry
      this.logger.error(`Failed to handle message ${message.MessageId}`, err);
    }
  }

  private async delete(receiptHandle: string): Promise<void> {
    await this.client.send(
      new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: receiptHandle }),
    );
  }

  private sleep(ms: number) {
    return new Promise((r) => setTimeout(r, ms));
  }
}