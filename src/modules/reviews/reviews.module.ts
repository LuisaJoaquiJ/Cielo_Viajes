import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ReviewsController } from './reviews.controller';
import { ReviewRateLimiter } from './review-rate-limiter';
import { ReviewSubmitGuard } from './review-submit.guard';
import { ReviewsService } from './reviews.service';
import { OBJECT_STORAGE, createObjectStorage } from './storage/storage.factory';

@Module({
  imports: [AuthModule],
  controllers: [ReviewsController],
  providers: [
    ReviewsService,
    ReviewRateLimiter,
    ReviewSubmitGuard,
    {
      provide: OBJECT_STORAGE,
      useFactory: () => createObjectStorage(),
    },
  ],
})
export class ReviewsModule {}
