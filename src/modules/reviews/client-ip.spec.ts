import type { Request } from 'express';
import { clientIp } from './client-ip';

describe('clientIp', () => {
  it('usa la IP que Express ya resolvió e ignora X-Forwarded-For', () => {
    const req = {
      ip: '203.0.113.8',
      socket: { remoteAddress: '203.0.113.8' },
      headers: { 'x-forwarded-for': '198.51.100.1, 203.0.113.8' },
    } as unknown as Request;

    expect(clientIp(req)).toBe('203.0.113.8');
  });

  it('quita el prefijo IPv4 mapeado en IPv6', () => {
    const req = {
      ip: '::ffff:198.51.100.10',
      socket: { remoteAddress: '::ffff:198.51.100.10' },
    } as unknown as Request;

    expect(clientIp(req)).toBe('198.51.100.10');
  });

  it('no usa un valor que no parece una IP', () => {
    const req = {
      ip: 'not a real address',
      socket: { remoteAddress: '' },
    } as unknown as Request;

    expect(clientIp(req)).toBe('unknown');
  });
});
