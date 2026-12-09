import { createObjectStorage } from './storage.factory';
import { LocalDiskStorage } from './local-disk.storage';

describe('createObjectStorage', () => {
  const previousDriver = process.env.STORAGE_DRIVER;
  const previousOrigin = process.env.APP_PUBLIC_URL;
  const s3Keys = [
    'S3_ENDPOINT',
    'S3_BUCKET',
    'S3_ACCESS_KEY_ID',
    'S3_SECRET_ACCESS_KEY',
    'S3_PUBLIC_BASE_URL',
  ] as const;
  const previousS3 = Object.fromEntries(
    s3Keys.map((key) => [key, process.env[key]]),
  );

  afterEach(() => {
    restore('STORAGE_DRIVER', previousDriver);
    restore('APP_PUBLIC_URL', previousOrigin);
    for (const key of s3Keys) {
      restore(key, previousS3[key]);
    }
  });

  it('usa disco local cuando no se configura otro driver', () => {
    delete process.env.STORAGE_DRIVER;
    process.env.APP_PUBLIC_URL = 'http://localhost:3001';
    expect(createObjectStorage()).toBeInstanceOf(LocalDiskStorage);
  });

  it('explica qué variable falta cuando el driver es s3', () => {
    process.env.STORAGE_DRIVER = 's3';
    for (const key of s3Keys) {
      delete process.env[key];
    }

    expect(() => createObjectStorage()).toThrow(/S3_ENDPOINT/);
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}
