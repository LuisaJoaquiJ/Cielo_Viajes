import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { REVIEW_THANK_YOU_MESSAGE } from './review.constants';
import { ReviewRateLimiter } from './review-rate-limiter';
import { ReviewsService, type UploadedImage } from './reviews.service';
import type { ObjectStorage } from './storage/object-storage';

type ReviewCreateCall = {
  data: {
    visibility: string;
    isPublished: boolean;
    status?: string;
    customerName: string;
    userId: string | null;
    photos?: {
      create: Array<{ url: string; storageKey: string; mimeType: string }>;
    };
  };
};

describe('ReviewsService create', () => {
  function setup() {
    const create = jest.fn<Promise<{ id: string }>, [ReviewCreateCall]>(() =>
      Promise.resolve({ id: 'rev-1' }),
    );
    const save = jest.fn<
      Promise<{ key: string; url: string }>,
      [{ buffer: Buffer; contentType: string }]
    >(() =>
      Promise.resolve({ key: 'photo.jpg', url: 'http://localhost/photo.jpg' }),
    );
    const assertAllowed = jest.fn();
    const prisma = {
      review: { create },
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      trip: { findFirst: jest.fn() },
      destination: { findFirst: jest.fn() },
    };
    const storage: ObjectStorage = {
      save,
      delete: jest.fn().mockResolvedValue(undefined),
      resolveLocalPath: jest.fn().mockReturnValue(null),
    };
    const service = new ReviewsService(
      prisma as unknown as PrismaService,
      storage,
      { assertAllowed } as unknown as ReviewRateLimiter,
    );

    return { service, create, save, assertAllowed };
  }

  const base = {
    customerName: 'Ana',
    comment: 'El viaje estuvo bien',
  };

  it.each([
    [1, 'INTERNAL', false],
    [3, 'INTERNAL', false],
    [4, 'PUBLIC', true],
    [5, 'PUBLIC', true],
  ])(
    'guarda rating %s como %s sin copiar un estado del cliente',
    async (rating, visibility, published) => {
      const { service, create } = setup();

      const result = await service.create(
        {
          ...base,
          rating,
          status: 'PUBLIC',
          isPublished: true,
          visibility: 'PUBLIC',
        } as never,
        [],
        null,
        '10.0.0.8',
      );

      expect(result).toEqual({ message: REVIEW_THANK_YOU_MESSAGE });
      const data = create.mock.calls[0][0].data;
      expect(data.visibility).toBe(visibility);
      expect(data.isPublished).toBe(published);
      expect(data.status).toBeUndefined();
      expect(data.customerName).toBe('Ana');
      expect(result).not.toHaveProperty('visibility');
      expect(result).not.toHaveProperty('isPublished');
    },
  );

  it('no guarda la opinión si el campo trampa viene lleno y responde igual', async () => {
    const { service, create, assertAllowed } = setup();

    const result = await service.create(
      { ...base, rating: 5, company: 'http://spam.test' },
      [],
      null,
      '10.0.0.9',
    );

    expect(result).toEqual({ message: REVIEW_THANK_YOU_MESSAGE });
    expect(create).not.toHaveBeenCalled();
    expect(assertAllowed).toHaveBeenCalledWith('10.0.0.9');
  });

  it('rechaza un archivo que no es una imagen aunque termine en .jpg', async () => {
    const { service, save } = setup();
    const fake: UploadedImage = {
      buffer: Buffer.from('<html>nope</html>'),
      size: 16,
    };

    await expect(
      service.create({ ...base, rating: 5 }, [fake], null, '10.0.0.1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(save).not.toHaveBeenCalled();
  });

  it('guarda la foto solo después de validar los bytes', async () => {
    const { service, create, save } = setup();
    const photo: UploadedImage = {
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43]),
      size: 6,
    };

    await service.create({ ...base, rating: 5 }, [photo], 'user-1', '10.0.0.1');

    expect(save).toHaveBeenCalledWith({
      buffer: photo.buffer,
      contentType: 'image/jpeg',
    });
    expect(create.mock.calls[0][0].data.photos.create[0]).toMatchObject({
      url: 'http://localhost/photo.jpg',
      storageKey: 'photo.jpg',
      mimeType: 'image/jpeg',
    });
    expect(create.mock.calls[0][0].data.userId).toBeNull();
  });
});
