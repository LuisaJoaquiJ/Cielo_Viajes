import type { Request } from 'express';

/**
 * Dirección que Express ya resolvió.
 * No leemos X-Forwarded-For aquí: el primer salto lo escribe el cliente
 * y serviría para saltarse el límite. En Render hay que arrancar con
 * TRUST_PROXY=1 para que Express use el salto que añade la plataforma
 * (el de la derecha) y ignore los que vengan por delante.
 */
export function clientIp(req: Pick<Request, 'ip' | 'socket'>): string {
  const raw = (req.ip || req.socket?.remoteAddress || '').replace(
    /^::ffff:/,
    '',
  );
  const normalized = raw.trim();
  if (!normalized || !/^[\da-fA-F.:]+$/.test(normalized)) {
    return 'unknown';
  }
  return normalized.slice(0, 80);
}
