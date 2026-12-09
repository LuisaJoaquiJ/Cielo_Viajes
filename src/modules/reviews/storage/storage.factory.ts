import path from 'path';
import { LocalDiskStorage } from './local-disk.storage';
import type { ObjectStorage } from './object-storage';
import { S3CompatibleStorage } from './s3-compatible.storage';

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `STORAGE_DRIVER=s3 requiere la variable ${name}. Revisa docs/resenas.md.`,
    );
  }
  return value;
}

export function createObjectStorage(): ObjectStorage {
  const driver = (process.env.STORAGE_DRIVER ?? 'local').trim().toLowerCase();

  if (driver === 'local' || driver === '') {
    const directory = process.env.LOCAL_UPLOAD_DIR?.trim()
      ? path.resolve(process.env.LOCAL_UPLOAD_DIR)
      : path.join(process.cwd(), 'uploads', 'reviews');
    const port = process.env.PORT ?? '3001';
    const origin = (
      process.env.APP_PUBLIC_URL ?? `http://localhost:${port}`
    ).replace(/\/$/, '');
    return new LocalDiskStorage(directory, origin);
  }

  if (driver === 's3') {
    return new S3CompatibleStorage({
      endpoint: requiredEnv('S3_ENDPOINT'),
      region: process.env.S3_REGION?.trim() || 'us-east-1',
      bucket: requiredEnv('S3_BUCKET'),
      accessKeyId: requiredEnv('S3_ACCESS_KEY_ID'),
      secretAccessKey: requiredEnv('S3_SECRET_ACCESS_KEY'),
      publicBaseUrl: requiredEnv('S3_PUBLIC_BASE_URL'),
      forcePathStyle:
        process.env.S3_FORCE_PATH_STYLE?.trim().toLowerCase() !== 'false',
      objectAcl: process.env.S3_OBJECT_ACL?.trim() || undefined,
    });
  }

  throw new Error(
    `STORAGE_DRIVER="${driver}" no es válido. Usa "local" o "s3".`,
  );
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
