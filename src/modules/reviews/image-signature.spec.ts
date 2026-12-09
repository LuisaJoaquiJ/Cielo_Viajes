import { detectImageMime } from './image-signature';

describe('detectImageMime', () => {
  it('reconoce JPEG, PNG, GIF y WEBP por el contenido', () => {
    expect(
      detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x00])),
    ).toBe('image/jpeg');
    expect(
      detectImageMime(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
      ),
    ).toBe('image/png');
    expect(detectImageMime(Buffer.from('GIF89aXXXX', 'ascii'))).toBe(
      'image/gif',
    );
    expect(detectImageMime(Buffer.from('GIF87aXXXX', 'ascii'))).toBe(
      'image/gif',
    );

    const webp = Buffer.alloc(12);
    webp.write('RIFF', 0, 'ascii');
    webp.write('WEBP', 8, 'ascii');
    expect(detectImageMime(webp)).toBe('image/webp');
  });

  it('rechaza HTML, SVG y archivos demasiado cortos aunque el nombre diga .jpg', () => {
    expect(
      detectImageMime(Buffer.from('<html><script>alert(1)</script>')),
    ).toBeNull();
    expect(
      detectImageMime(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      ),
    ).toBeNull();
    expect(detectImageMime(Buffer.from([0xff, 0xd8]))).toBeNull();
    expect(detectImageMime(Buffer.alloc(0))).toBeNull();
  });
});
