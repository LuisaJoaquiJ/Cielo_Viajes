import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ReviewsController } from './reviews.controller';
import { ReviewRateLimiter } from './review-rate-limiter';
import { ReviewsService } from './reviews.service';
import { OBJECT_STORAGE, createObjectStorage } from './storage/storage.factory';

@Module({
  imports: [AuthModule],
  controllers: [ReviewsController],
  providers: [
    ReviewsService,
    ReviewRateLimiter,
    {
      provide: OBJECT_STORAGE,
      useFactory: () => createObjectStorage(),
    },
  ],
})
export class ReviewsModule {}
