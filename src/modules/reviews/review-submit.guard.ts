import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { clientIp } from './client-ip';
import { ReviewRateLimiter } from './review-rate-limiter';

/**
 * Corre antes del interceptor de Multer, así un envío de más
 * no llega a reservar memoria para las fotos.
 */
@Injectable()
export class ReviewSubmitGuard implements CanActivate {
  constructor(private readonly rateLimiter: ReviewRateLimiter) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    this.rateLimiter.assertAllowed(clientIp(req));
    return true;
  }
}
