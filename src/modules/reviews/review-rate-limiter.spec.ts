import { HttpException } from '@nestjs/common';
import { ReviewRateLimiter, takeRateLimitSlot } from './review-rate-limiter';

describe('takeRateLimitSlot', () => {
  it('permite hasta el máximo y luego bloquea dentro de la ventana', () => {
    const buckets = new Map<string, number[]>();

    expect(takeRateLimitSlot(buckets, '10.0.0.1', 0, 1000, 2)).toBe(true);
    expect(takeRateLimitSlot(buckets, '10.0.0.1', 100, 1000, 2)).toBe(true);
    expect(takeRateLimitSlot(buckets, '10.0.0.1', 200, 1000, 2)).toBe(false);
    expect(takeRateLimitSlot(buckets, '10.0.0.2', 200, 1000, 2)).toBe(true);
    expect(takeRateLimitSlot(buckets, '10.0.0.1', 1200, 1000, 2)).toBe(true);
  });
});

describe('ReviewRateLimiter', () => {
  const previousMax = process.env.REVIEW_RATE_LIMIT_MAX;
  const previousWindow = process.env.REVIEW_RATE_LIMIT_WINDOW_MS;
  const previousKeys = process.env.REVIEW_RATE_LIMIT_MAX_KEYS;

  afterEach(() => {
    restore('REVIEW_RATE_LIMIT_MAX', previousMax);
    restore('REVIEW_RATE_LIMIT_WINDOW_MS', previousWindow);
    restore('REVIEW_RATE_LIMIT_MAX_KEYS', previousKeys);
  });

  it('responde 429 cuando se supera el límite configurado', () => {
    process.env.REVIEW_RATE_LIMIT_MAX = '2';
    process.env.REVIEW_RATE_LIMIT_WINDOW_MS = '1000';
    const limiter = new ReviewRateLimiter();

    limiter.assertAllowed('1.1.1.1', 0);
    limiter.assertAllowed('1.1.1.1', 10);

    expect(() => limiter.assertAllowed('1.1.1.1', 20)).toThrow(HttpException);
    expect(() => limiter.assertAllowed('1.1.1.1', 1500)).not.toThrow();
  });

  it('no abre cubetas nuevas cuando el mapa ya está lleno', () => {
    process.env.REVIEW_RATE_LIMIT_MAX_KEYS = '2';
    const limiter = new ReviewRateLimiter();

    limiter.assertAllowed('10.0.0.1', 0);
    limiter.assertAllowed('10.0.0.2', 0);

    expect(() => limiter.assertAllowed('10.0.0.3', 0)).toThrow(HttpException);
    expect(() => limiter.assertAllowed('10.0.0.1', 1)).not.toThrow();
  });
});

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
