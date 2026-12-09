import { randomUUID } from 'crypto';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { ObjectCannedACL } from '@aws-sdk/client-s3';
import { extensionForMime, type ReviewImageMime } from '../image-signature';
import type { ObjectStorage, StoredObject } from './object-storage';

export interface S3StorageOptions {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
  forcePathStyle: boolean;
  objectAcl?: string;
}

export class S3CompatibleStorage implements ObjectStorage {
  private readonly client: S3Client;

  constructor(private readonly options: S3StorageOptions) {
    this.client = new S3Client({
      region: options.region,
      endpoint: options.endpoint,
      forcePathStyle: options.forcePathStyle,
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
    });
  }

  async save(input: {
    buffer: Buffer;
    contentType: string;
  }): Promise<StoredObject> {
    const extension = extensionForMime(input.contentType as ReviewImageMime);
    const key = `reviews/${randomUUID()}${extension}`;
    const acl = this.options.objectAcl
      ? { ACL: this.options.objectAcl as ObjectCannedACL }
      : {};

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
        Body: input.buffer,
        ContentType: input.contentType,
        CacheControl: 'public, max-age=31536000',
        ...acl,
      }),
    );

    const base = this.options.publicBaseUrl.replace(/\/$/, '');
    const url = `${base}/${key
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/')}`;
    return { key, url };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
      }),
    );
  }

  resolveLocalPath(): string | null {
    return null;
  }
}
