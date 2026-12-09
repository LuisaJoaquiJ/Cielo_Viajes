import { createHmac } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { MercadoPagoPaymentProvider } from './mercadopago.provider';

describe('MercadoPagoPaymentProvider', () => {
  const config = {
    get: (key: string) =>
      key === 'payments.mercadoPago.webhookSecret' ? 'mp-secret' : '',
  };
  const provider = new MercadoPagoPaymentProvider(config as never);

  it('no aprueba con el estado ni la referencia del cuerpo, aunque la firma sea válida', () => {
    const dataId = '999';
    const requestId = 'req-1';
    const ts = '1700000000';
    const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
    const v1 = createHmac('sha256', 'mp-secret').update(manifest).digest('hex');

    expect(() =>
      provider.verifyWebhook({
        rawBody: undefined,
        headers: {
          'x-request-id': requestId,
          'x-signature': `ts=${ts},v1=${v1}`,
        },
        payload: {
          data: { id: dataId },
          status: 'APPROVED',
          external_reference: 'CIELO-ajena',
        },
      }),
    ).toThrow(ForbiddenException);
  });
});
