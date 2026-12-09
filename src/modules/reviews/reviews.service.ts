import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewFollowUpDto } from './dto/update-review-follow-up.dto';
import { detectImageMime } from './image-signature';
import {
  REVIEW_MAX_PHOTO_BYTES,
  REVIEW_MAX_PHOTOS,
  REVIEW_THANK_YOU_MESSAGE,
} from './review.constants';
import { isPublishedForRating, visibilityForRating } from './review-visibility';
import type { ObjectStorage, StoredObject } from './storage/object-storage';
import { OBJECT_STORAGE } from './storage/storage.factory';

export interface UploadedImage {
  buffer: Buffer;
  size: number;
}

const publicReviewSelect = {
  id: true,
  rating: true,
  title: true,
  comment: true,
  customerName: true,
  createdAt: true,
  photos: {
    select: { id: true, url: true },
    orderBy: { createdAt: 'asc' as const },
  },
};

const internalReviewSelect = {
  id: true,
  rating: true,
  title: true,
  comment: true,
  customerName: true,
  visibility: true,
  isPublished: true,
  followedUp: true,
  internalNote: true,
  createdAt: true,
  photos: {
    select: { id: true, url: true },
    orderBy: { createdAt: 'asc' as const },
  },
  user: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
};

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);
  private readonly db: PrismaClient;

  constructor(
    prisma: PrismaService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {
    // PrismaService se construye con require() y pierde los tipos del cliente.
    this.db = prisma as unknown as PrismaClient;
  }

  listPublic() {
    return this.db.review.findMany({
      where: { visibility: 'PUBLIC', isPublished: true },
      orderBy: { createdAt: 'desc' },
      take: 24,
      select: publicReviewSelect,
    });
  }

  async publicSummary() {
    const where = { visibility: 'PUBLIC' as const, isPublished: true };
    const [count, aggregate] = await Promise.all([
      this.db.review.count({ where }),
      this.db.review.aggregate({ where, _avg: { rating: true } }),
    ]);
    const average = aggregate._avg.rating;

    return {
      count,
      average: average == null ? null : Number(average),
    };
  }

  listByTrip(tripId: string) {
    return this.db.review.findMany({
      where: { tripId, visibility: 'PUBLIC', isPublished: true },
      orderBy: { createdAt: 'desc' },
      take: 24,
      select: publicReviewSelect,
    });
  }

  listInternal() {
    return this.db.review.findMany({
      where: { visibility: 'INTERNAL' },
      orderBy: [{ followedUp: 'asc' }, { createdAt: 'desc' }],
      take: 100,
      select: internalReviewSelect,
    });
  }

  async create(
    dto: CreateReviewDto,
    files: UploadedImage[],
    userId: string | null,
  ): Promise<{ message: string }> {
    if (dto.company?.trim()) {
      return { message: REVIEW_THANK_YOU_MESSAGE };
    }

    await this.assertTrip(dto.tripId);
    await this.assertDestination(dto.destinationId);
    const linkedUserId = await this.resolveUserId(userId);
    const accepted = this.validatePhotos(files);
    const visibility = visibilityForRating(dto.rating);
    const isPublished = isPublishedForRating(dto.rating);

    const stored: StoredObject[] = [];
    try {
      for (const photo of accepted) {
        stored.push(await this.storage.save(photo));
      }

      const review = await this.db.review.create({
        data: {
          rating: dto.rating,
          comment: dto.comment,
          customerName: dto.customerName,
          title: dto.title ?? null,
          visibility,
          isPublished,
          userId: linkedUserId,
          tripId: dto.tripId ?? null,
          destinationId: dto.destinationId ?? null,
          ...(stored.length
            ? {
                photos: {
                  create: stored.map((item, index) => ({
                    url: item.url,
                    storageKey: item.key,
                    mimeType: accepted[index].contentType,
                  })),
                },
              }
            : {}),
        },
        select: { id: true },
      });

      this.logger.log(`Opinión ${review.id} guardada como ${visibility}`);
      return { message: REVIEW_THANK_YOU_MESSAGE };
    } catch (error) {
      await this.deleteStored(stored);
      if (error instanceof HttpException) {
        throw error;
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException(
          'No encontramos el viaje o el destino indicado.',
        );
      }
      this.logger.error(
        'No se pudo guardar la opinión',
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'No pudimos guardar tu opinión. Inténtalo de nuevo en unos minutos.',
      );
    }
  }

  async updateFollowUp(id: string, dto: UpdateReviewFollowUpDto) {
    if (dto.followedUp === undefined && dto.internalNote === undefined) {
      throw new BadRequestException(
        'Indica el seguimiento o escribe una nota interna.',
      );
    }

    const existing = await this.db.review.findUnique({
      where: { id },
      select: { id: true, visibility: true },
    });

    if (!existing || existing.visibility !== 'INTERNAL') {
      throw new NotFoundException(
        'No encontramos esa opinión en la bandeja interna.',
      );
    }

    return this.db.review.update({
      where: { id },
      data: {
        ...(dto.followedUp !== undefined ? { followedUp: dto.followedUp } : {}),
        ...(dto.internalNote !== undefined
          ? { internalNote: dto.internalNote }
          : {}),
      },
      select: internalReviewSelect,
    });
  }

  private validatePhotos(
    files: UploadedImage[],
  ): { buffer: Buffer; contentType: string }[] {
    if (files.length > REVIEW_MAX_PHOTOS) {
      throw new BadRequestException(
        `Puedes adjuntar hasta ${REVIEW_MAX_PHOTOS} fotos.`,
      );
    }

    return files.map((file) => {
      const size = file.buffer?.length ?? file.size ?? 0;
      if (!file.buffer || size === 0) {
        throw new BadRequestException('No pudimos leer una de las fotos.');
      }
      if (size > REVIEW_MAX_PHOTO_BYTES) {
        throw new BadRequestException(
          `Cada foto puede pesar como máximo ${Math.round(REVIEW_MAX_PHOTO_BYTES / (1024 * 1024))} MB.`,
        );
      }

      const contentType = detectImageMime(file.buffer);
      if (!contentType) {
        throw new BadRequestException(
          'Solo aceptamos fotos JPG, PNG, WEBP o GIF. Revisa que el archivo sea una imagen de verdad.',
        );
      }

      return { buffer: file.buffer, contentType };
    });
  }

  private async resolveUserId(userId: string | null): Promise<string | null> {
    if (!userId) {
      return null;
    }

    const user = await this.db.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: { id: true },
    });

    return user?.id ?? null;
  }

  private async assertTrip(tripId?: string) {
    if (!tripId) {
      return;
    }

    const trip = await this.db.trip.findFirst({
      where: { id: tripId, deletedAt: null },
      select: { id: true },
    });
    if (!trip) {
      throw new BadRequestException('No encontramos el viaje indicado.');
    }
  }

  private async assertDestination(destinationId?: string) {
    if (!destinationId) {
      return;
    }

    const destination = await this.db.destination.findFirst({
      where: { id: destinationId },
      select: { id: true },
    });
    if (!destination) {
      throw new BadRequestException('No encontramos el destino indicado.');
    }
  }

  private async deleteStored(stored: StoredObject[]) {
    await Promise.all(
      stored.map((item) =>
        this.storage.delete(item.key).catch(() => undefined),
      ),
    );
  }
}
