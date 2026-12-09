import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  StreamableFile,
  UploadedFiles,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { createReadStream, statSync } from 'fs';
import { JwtService } from '@nestjs/jwt';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewFollowUpDto } from './dto/update-review-follow-up.dto';
import { mimeFromFileName } from './image-signature';
import { REVIEW_MAX_PHOTO_BYTES, REVIEW_MAX_PHOTOS } from './review.constants';
import { ReviewUploadExceptionFilter } from './review-upload.filter';
import { ReviewsService } from './reviews.service';
import { OBJECT_STORAGE } from './storage/storage.factory';
import type { ObjectStorage } from './storage/object-storage';

export function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim().slice(0, 80);
  }

  return (req.ip || 'unknown').slice(0, 80);
}

@Controller('reviews')
@UseGuards(RolesGuard)
export class ReviewsController {
  constructor(
    private readonly reviewsService: ReviewsService,
    private readonly jwtService: JwtService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  @Public()
  @Get('public')
  listPublic() {
    return this.reviewsService.listPublic();
  }

  @Public()
  @Get('trip/:tripId')
  listByTrip(@Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.reviewsService.listByTrip(tripId);
  }

  @Get('internal')
  @Roles(Role.ADMIN, Role.AGENT)
  listInternal() {
    return this.reviewsService.listInternal();
  }

  @Public()
  @Get('media/:fileName')
  media(@Param('fileName') fileName: string): StreamableFile {
    const filePath = this.storage.resolveLocalPath(fileName);
    if (!filePath) {
      throw new NotFoundException('Foto no encontrada');
    }

    const type = mimeFromFileName(fileName) ?? 'application/octet-stream';
    return new StreamableFile(createReadStream(filePath), {
      type,
      length: statSync(filePath).size,
      disposition: `inline; filename="${fileName}"`,
    });
  }

  @Public()
  @Post()
  @UseFilters(ReviewUploadExceptionFilter)
  @UseInterceptors(
    FilesInterceptor('photos', REVIEW_MAX_PHOTOS, {
      storage: memoryStorage(),
      limits: { fileSize: REVIEW_MAX_PHOTO_BYTES, files: REVIEW_MAX_PHOTOS },
    }),
  )
  async create(
    @Body() dto: CreateReviewDto,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Req() req: Request,
  ) {
    return this.reviewsService.create(
      dto,
      files ?? [],
      await this.optionalUserId(req),
      clientIp(req),
    );
  }

  @Patch(':id/follow-up')
  @Roles(Role.ADMIN, Role.AGENT)
  followUp(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReviewFollowUpDto,
  ) {
    return this.reviewsService.updateFollowUp(id, dto);
  }

  private async optionalUserId(req: Request): Promise<string | null> {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return null;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      return null;
    }

    try {
      const payload = await this.jwtService.verifyAsync<{ sub?: string }>(
        token,
      );
      return payload.sub ?? null;
    } catch {
      return null;
    }
  }
}
