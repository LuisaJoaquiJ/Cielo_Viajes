import { createHmac } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  CreateCheckoutInput,
  CreateCheckoutResult,
  NormalizedPaymentEvent,
  PaymentProviderPort,
  WebhookRequest,
  headerValue,
  timingSafeEqualHex,
} from './payment-provider.interface';

/**
 * ÚNICO archivo que hay que completar para cobrar con Mercado Pago.
 *
 * 1. PAYMENTS_PROVIDER=mercadopago y PAYMENTS_SIMULATION_ENABLED=false.
 * 2. MERCADOPAGO_ACCESS_TOKEN y MERCADOPAGO_WEBHOOK_SECRET.
 * 3. En Mercado Pago, notificación Webhooks a:
 *    https://<tu-api>/api/payments/webhooks/mercadopago
 * 4. createCheckout debe hacer POST https://api.mercadopago.com/checkout/preferences
 *    con Authorization: Bearer MERCADOPAGO_ACCESS_TOKEN y el cuerpo de buildPreferenceBody.
 *    Devuelve init_point (redirectUrl) y el id de la preferencia (externalId).
 *    external_reference tiene que ser CIELO-<bookingCode>, que es lo que ya guardamos.
 * 5. verifyWebhook ya valida x-signature. Si el aviso solo trae data.id, consulta
 *    GET /v1/payments/{id} y arma el NormalizedPaymentEvent (el esqueleto está abajo).
 */
export class MercadoPagoPaymentProvider implements PaymentProviderPort {
  readonly name = 'mercadopago' as const;

  constructor(private readonly config: ConfigService) {}

  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const body = this.buildPreferenceBody(input);
    void body;
    throw new BadRequestException(
      'Mercado Pago aún no crea la preferencia. Completa createCheckout en src/modules/payments/providers/mercadopago.provider.ts.',
    );
  }

  verifyWebhook(request: WebhookRequest): NormalizedPaymentEvent {
    const secret =
      this.config.get<string>('payments.mercadoPago.webhookSecret') ?? '';
    if (!secret) {
      throw new ForbiddenException('Falta MERCADOPAGO_WEBHOOK_SECRET.');
    }

    const dataId = readDataId(request);
    const requestId = headerValue(request.headers, 'x-request-id');
    const signature = headerValue(request.headers, 'x-signature');
    const parts = Object.fromEntries(
      signature.split(',').map((piece) => {
        const [key, value] = piece.split('=');
        return [key?.trim(), value?.trim() ?? ''];
      }),
    );
    const ts = parts.ts ?? '';
    const v1 = parts.v1 ?? '';
    if (!dataId || !ts || !v1) {
      throw new ForbiddenException('Firma de Mercado Pago incompleta.');
    }

    const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
    const expected = createHmac('sha256', secret)
      .update(manifest)
      .digest('hex');
    if (!timingSafeEqualHex(v1, expected)) {
      throw new ForbiddenException('Firma de Mercado Pago inválida.');
    }

    const body = (request.payload ?? {}) as {
      action?: string;
      external_reference?: string;
      status?: string;
    };
    const reference = body.external_reference ?? '';
    if (!reference) {
      throw new ForbiddenException(
        'La notificación no trae external_reference. Después de verificar la firma, consulta el pago en la API de Mercado Pago y devuelve ese campo.',
      );
    }

    const status = (body.status ?? '').toUpperCase();
    return {
      externalId: dataId,
      externalReference: reference,
      providerStatus: status,
      approved: status === 'APPROVED',
      rejected: status === 'REJECTED' || status === 'CANCELLED',
      idempotencyKey: `${dataId}:${requestId || body.action || status}`,
      raw: request.payload,
    };
  }

  buildPreferenceBody(input: CreateCheckoutInput) {
    if (!this.config.get<string>('payments.mercadoPago.accessToken')) {
      throw new BadRequestException('Falta MERCADOPAGO_ACCESS_TOKEN.');
    }
    return {
      items: [
        {
          title: input.description,
          quantity: 1,
          currency_id: input.currency || 'COP',
          unit_price: input.amount,
        },
      ],
      external_reference: `CIELO-${input.bookingCode}`,
      payer: { email: input.customerEmail },
      back_urls: {
        success: input.returnUrl,
        pending: input.returnUrl,
        failure: input.returnUrl,
      },
      auto_return: 'approved',
      notification_url: '',
    };
  }
}

function readDataId(request: WebhookRequest): string {
  const query = headerValue(request.headers, 'x-data-id');
  if (query) return query;
  const body = request.payload as { data?: { id?: string | number } } | null;
  return body?.data?.id == null ? '' : String(body.data.id);
}
