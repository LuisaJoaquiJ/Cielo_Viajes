import { createHash } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { WompiPaymentProvider } from './wompi.provider';

describe('WompiPaymentProvider', () => {
  let privateKey = '';
  const config = {
    get: (key: string) => {
      if (key === 'payments.wompi.eventsSecret') return 'events-secret';
      if (key === 'payments.wompi.privateKey') return privateKey;
      return '';
    },
  };
  const provider = new WompiPaymentProvider(config as never);

  function payload(checksum: string, signReference = false) {
    const properties = [
      'transaction.id',
      'transaction.status',
      'transaction.amount_in_cents',
    ];
    if (signReference) properties.push('transaction.reference');
    return {
      timestamp: 1700000000,
      sent_at: '2026-01-01T00:00:00.000Z',
      signature: { properties, checksum },
      data: {
        transaction: {
          id: 'tx-1',
          status: 'APPROVED',
          amount_in_cents: 150000,
          reference: 'CIELO-atacante',
        },
      },
    };
  }

  beforeEach(() => {
    privateKey = '';
    jest.restoreAllMocks();
  });

  it('usa la referencia solo cuando viene dentro de la firma', async () => {
    const concatenated = `tx-1APPROVED150000CIELO-atacante1700000000events-secret`;
    const checksum = createHash('sha256').update(concatenated).digest('hex');
    const event = await provider.verifyWebhook({
      rawBody: undefined,
      headers: {},
      payload: payload(checksum, true),
    });

    expect(event.approved).toBe(true);
    expect(event.externalId).toBe('tx-1');
    expect(event.externalReference).toBe('CIELO-atacante');
  });

  it('pide la referencia a la API y no usa la del cuerpo', async () => {
    privateKey = 'prv_test_demo';
    const concatenated = `tx-1APPROVED1500001700000000events-secret`;
    const checksum = createHash('sha256').update(concatenated).digest('hex');
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          data: { reference: 'CIELO-real', status: 'APPROVED' },
        }),
    } as Response);

    const event = await provider.verifyWebhook({
      rawBody: undefined,
      headers: {},
      payload: payload(checksum),
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://sandbox.wompi.co/v1/transactions/tx-1',
      expect.objectContaining({
        headers: { Authorization: 'Bearer prv_test_demo' },
      }),
    );
    expect(event.externalReference).toBe('CIELO-real');
    expect(event.approved).toBe(true);
  });

  it('rechaza una firma alterada', async () => {
    await expect(
      provider.verifyWebhook({
        rawBody: undefined,
        headers: {},
        payload: payload('firma-invalida'),
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
