import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { mkdir, unlink, writeFile } from 'fs/promises';
import path from 'path';
import { extensionForMime, type ReviewImageMime } from '../image-signature';
import type { ObjectStorage, StoredObject } from './object-storage';

const SAFE_FILE_NAME = /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$/i;

export class LocalDiskStorage implements ObjectStorage {
  constructor(
    private readonly directory: string,
    private readonly publicOrigin: string,
  ) {}

  async save(input: {
    buffer: Buffer;
    contentType: string;
  }): Promise<StoredObject> {
    const extension = extensionForMime(input.contentType as ReviewImageMime);
    const key = `${randomUUID()}${extension}`;
    await mkdir(this.directory, { recursive: true });
    await writeFile(path.join(this.directory, key), input.buffer);

    const origin = this.publicOrigin.replace(/\/$/, '');
    return {
      key,
      url: `${origin}/api/reviews/media/${encodeURIComponent(key)}`,
    };
  }

  async delete(key: string): Promise<void> {
    const safeName = this.safeName(key);
    if (!safeName) {
      return;
    }

    await unlink(path.join(this.directory, safeName)).catch(() => undefined);
  }

  resolveLocalPath(fileName: string): string | null {
    const safeName = this.safeName(fileName);
    if (!safeName) {
      return null;
    }

    const directory = path.resolve(this.directory);
    const fullPath = path.resolve(directory, safeName);
    if (!fullPath.startsWith(`${directory}${path.sep}`)) {
      return null;
    }

    return existsSync(fullPath) ? fullPath : null;
  }

  private safeName(key: string): string | null {
    if (path.basename(key) !== key || !SAFE_FILE_NAME.test(key)) {
      return null;
    }
    return key;
  }
}
