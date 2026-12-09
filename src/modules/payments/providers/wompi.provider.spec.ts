import { createHash } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { WompiPaymentProvider } from './wompi.provider';

describe('WompiPaymentProvider', () => {
  const config = {
    get: (key: string) =>
      key === 'payments.wompi.eventsSecret' ? 'events-secret' : '',
  };
  const provider = new WompiPaymentProvider(config as never);

  function payload(checksum: string) {
    return {
      timestamp: 1700000000,
      sent_at: '2026-01-01T00:00:00.000Z',
      signature: {
        properties: [
          'transaction.id',
          'transaction.status',
          'transaction.amount_in_cents',
        ],
        checksum,
      },
      data: {
        transaction: {
          id: 'tx-1',
          status: 'APPROVED',
          amount_in_cents: 150000,
          reference: 'CIELO-abc',
        },
      },
    };
  }

  it('verifica el checksum y normaliza el pago aprobado', () => {
    const concatenated = `tx-1APPROVED1500001700000000events-secret`;
    const checksum = createHash('sha256').update(concatenated).digest('hex');
    const event = provider.verifyWebhook({
      rawBody: undefined,
      headers: {},
      payload: payload(checksum),
    });

    expect(event.approved).toBe(true);
    expect(event.externalReference).toBe('CIELO-abc');
    expect(event.externalId).toBe('tx-1');
  });

  it('rechaza una firma alterada', () => {
    expect(() =>
      provider.verifyWebhook({
        rawBody: undefined,
        headers: {},
        payload: payload('firma-invalida'),
      }),
    ).toThrow(ForbiddenException);
  });
});
