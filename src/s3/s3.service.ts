import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';

@Injectable()
export class S3Service {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly logger = new Logger(S3Service.name);

  constructor(private readonly config: ConfigService) {
    this.client = new S3Client({
      region: config.getOrThrow('AWS_REGION'),
      // credentials: {
      //   accessKeyId: config.getOrThrow('AWS_ACCESS_KEY_ID'),
      //   secretAccessKey: config.getOrThrow('AWS_SECRET_ACCESS_KEY'),
      // },
    });
    this.bucket = config.getOrThrow('S3_BUCKET');
  }

  /**
   * Returns a presigned PUT URL the frontend uses to upload directly to S3.
   * Default expiry: 5 minutes — enough for any reasonable file size.
   */
  async generatePresignedPutUrl(
    s3Key: string,
    contentType: string,
    expiresIn = 300,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: s3Key,
      ContentType: contentType,
    });
    return getSignedUrl(this.client, command, { expiresIn });
  }

  /**
   * Downloads S3 object into memory as a Buffer.
   * Called only by the SQS consumer (preview extraction) and the importer.
   */
  async downloadToBuffer(s3Key: string): Promise<Buffer> {
    this.logger.log(`Downloading s3://${this.bucket}/${s3Key}`);
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: s3Key });
    const response = await this.client.send(command);
    const stream = response.Body as Readable;

    return new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }
}