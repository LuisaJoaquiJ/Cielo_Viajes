import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';
import { LocalDiskStorage } from './local-disk.storage';

describe('LocalDiskStorage', () => {
  it('guarda la foto, la encuentra y no acepta rutas fuera de la carpeta', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'reviews-'));
    const storage = new LocalDiskStorage(directory, 'http://localhost:3001');

    try {
      const saved = await storage.save({
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
        contentType: 'image/jpeg',
      });

      expect(saved.url).toBe(
        `http://localhost:3001/api/reviews/media/${encodeURIComponent(saved.key)}`,
      );
      expect(storage.resolveLocalPath(saved.key)).toContain(saved.key);
      expect(storage.resolveLocalPath('../.env')).toBeNull();
      expect(storage.resolveLocalPath('..\\secret.jpg')).toBeNull();
      expect(storage.resolveLocalPath(`${saved.key}.txt`)).toBeNull();

      await storage.delete(saved.key);
      expect(storage.resolveLocalPath(saved.key)).toBeNull();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
