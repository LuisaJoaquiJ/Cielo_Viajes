import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

/** Devuelve true si todavía cabe otro intento dentro de la ventana. */
export function takeRateLimitSlot(
  buckets: Map<string, number[]>,
  key: string,
  now: number,
  windowMs: number,
  max: number,
): boolean {
  const recent = (buckets.get(key) ?? []).filter(
    (timestamp) => now - timestamp < windowMs,
  );

  if (recent.length >= max) {
    buckets.set(key, recent);
    return false;
  }

  recent.push(now);
  buckets.set(key, recent);
  return true;
}

@Injectable()
export class ReviewRateLimiter {
  private readonly hits = new Map<string, number[]>();

  assertAllowed(key: string, now = Date.now()): void {
    const windowMs = readPositiveInt(
      process.env.REVIEW_RATE_LIMIT_WINDOW_MS,
      60 * 60 * 1000,
    );
    const max = readPositiveInt(process.env.REVIEW_RATE_LIMIT_MAX, 5);
    const maxKeys = readPositiveInt(
      process.env.REVIEW_RATE_LIMIT_MAX_KEYS,
      5000,
    );

    for (const [bucketKey, stamps] of this.hits) {
      if (stamps.every((timestamp) => now - timestamp >= windowMs)) {
        this.hits.delete(bucketKey);
      }
    }

    const isNewKey = !this.hits.has(key);
    if (isNewKey && this.hits.size >= maxKeys) {
      this.reject();
    }

    if (!takeRateLimitSlot(this.hits, key, now, windowMs, max)) {
      this.reject();
    }
  }

  private reject(): never {
    throw new HttpException(
      'Recibimos varias opiniones desde tu conexión. Espera un momento e inténtalo de nuevo.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
