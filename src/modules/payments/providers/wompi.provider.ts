import { createHash } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  CreateCheckoutInput,
  CreateCheckoutResult,
  NormalizedPaymentEvent,
  PaymentProviderPort,
  WebhookRequest,
  timingSafeEqualHex,
} from './payment-provider.interface';

type WompiEvent = {
  event?: string;
  timestamp?: number;
  sent_at?: string;
  signature?: { checksum?: string; properties?: string[] };
  data?: { transaction?: Record<string, unknown> };
};

/**
 * ÚNICO archivo que hay que completar para cobrar con Wompi.
 *
 * 1. En Render (o el host de la API) define:
 *    PAYMENTS_PROVIDER=wompi
 *    PAYMENTS_SIMULATION_ENABLED=false
 *    WOMPI_PUBLIC_KEY, WOMPI_PRIVATE_KEY, WOMPI_INTEGRITY_SECRET, WOMPI_EVENTS_SECRET
 * 2. En el dashboard de Wompi, URL de eventos:
 *    https://<tu-api>/api/payments/webhooks/wompi
 * 3. Implementa el POST de createCheckout (el cuerpo ya está armado en buildPaymentLinkBody).
 *    Sandbox: https://sandbox.wompi.co/v1/payment_links
 *    Producción: https://production.wompi.co/v1/payment_links
 *    Authorization: Bearer WOMPI_PRIVATE_KEY
 * 4. Guarda el id del link en externalId. El webhook verifica el checksum y, si la
 *    referencia no viene firmada, la lee con GET /v1/transactions/{id}. Esa referencia
 *    CIELO-<código> es la que ya está en el pago y confirma la reserva.
 * No actives PAYMENTS_SIMULATION_ENABLED en producción.
 */
export class WompiPaymentProvider implements PaymentProviderPort {
  readonly name = 'wompi' as const;

  constructor(private readonly config: ConfigService) {}

  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const body = this.buildPaymentLinkBody(input);
    // El resto del flujo ya redirige a redirectUrl. Aquí falta el fetch a Wompi.
    void body;
    throw new BadRequestException(
      'Wompi aún no crea el link de pago. Completa createCheckout en src/modules/payments/providers/wompi.provider.ts.',
    );
  }

  async verifyWebhook(
    request: WebhookRequest,
  ): Promise<NormalizedPaymentEvent> {
    const secret = this.config.get<string>('payments.wompi.eventsSecret') ?? '';
    if (!secret) {
      throw new ForbiddenException('Falta WOMPI_EVENTS_SECRET.');
    }

    const event = (request.payload ?? {}) as WompiEvent;
    const checksum = event.signature?.checksum ?? '';
    const properties = event.signature?.properties ?? [];
    const timestamp = event.timestamp;
    if (!checksum || properties.length === 0 || timestamp == null) {
      throw new ForbiddenException('Evento de Wompi incompleto.');
    }

    const concatenated =
      properties
        .map((property) => readPath(event.data ?? {}, property))
        .join('') +
      String(timestamp) +
      secret;
    const expected = createHash('sha256').update(concatenated).digest('hex');
    if (!timingSafeEqualHex(checksum.toLowerCase(), expected.toLowerCase())) {
      throw new ForbiddenException('Firma de Wompi inválida.');
    }

    const transaction = event.data?.transaction ?? {};
    const signed = new Set(properties);
    const id = signed.has('transaction.id') ? asText(transaction.id) : '';
    if (!id) {
      throw new ForbiddenException(
        'El evento de Wompi no firma el id de la transacción.',
      );
    }
    let reference = signed.has('transaction.reference')
      ? asText(transaction.reference)
      : '';
    let status = signed.has('transaction.status')
      ? asText(transaction.status).toUpperCase()
      : '';
    let amount = signed.has('transaction.amount_in_cents')
      ? centsToAmount(transaction.amount_in_cents)
      : null;
    if (!reference) {
      const remote = await this.fetchTransaction(id);
      reference = remote.reference;
      status = remote.status;
      amount = remote.amount;
    }

    return {
      externalId: id,
      externalReference: reference,
      amount,
      providerStatus: status,
      approved: status === 'APPROVED',
      rejected:
        status === 'DECLINED' || status === 'ERROR' || status === 'VOIDED',
      idempotencyKey: `${id || reference}:${event.sent_at ?? timestamp}:${status}`,
      raw: request.payload,
    };
  }

  /**
   * La referencia CIELO-… no suele venir en la firma. Se pide a Wompi con el id
   * firmado y la llave privada, nunca se copia del JSON del webhook.
   */
  private async fetchTransaction(id: string) {
    const privateKey =
      this.config.get<string>('payments.wompi.privateKey') ?? '';
    if (!privateKey) {
      throw new ForbiddenException(
        'Falta WOMPI_PRIVATE_KEY para leer la transacción firmada.',
      );
    }
    const host = privateKey.includes('_test_')
      ? 'https://sandbox.wompi.co'
      : 'https://production.wompi.co';
    const response = await fetch(
      `${host}/v1/transactions/${encodeURIComponent(id)}`,
      { headers: { Authorization: `Bearer ${privateKey}` } },
    );
    if (!response.ok) {
      throw new ForbiddenException('Wompi no confirmó la transacción.');
    }
    const body = (await response.json()) as {
      data?: {
        reference?: unknown;
        status?: unknown;
        amount_in_cents?: unknown;
      };
    };
    const reference = asText(body.data?.reference);
    const status = asText(body.data?.status).toUpperCase();
    if (!reference) {
      throw new ForbiddenException(
        'La transacción de Wompi no trae referencia.',
      );
    }
    return {
      reference,
      status,
      amount: centsToAmount(body.data?.amount_in_cents),
    };
  }

  /** Cuerpo listo para POST /v1/payment_links. amount va en centavos. */
  buildPaymentLinkBody(input: CreateCheckoutInput) {
    const integrity = this.config.get<string>('payments.wompi.integritySecret');
    if (!integrity || !this.config.get<string>('payments.wompi.privateKey')) {
      throw new BadRequestException(
        'Faltan WOMPI_PRIVATE_KEY o WOMPI_INTEGRITY_SECRET.',
      );
    }
    const reference = `CIELO-${input.bookingCode}`;
    const amountInCents = Math.round(input.amount * 100);
    const currency = input.currency || 'COP';
    const signature = createHash('sha256')
      .update(`${reference}${amountInCents}${currency}${integrity}`)
      .digest('hex');
    return {
      name: input.description,
      description: input.description,
      single_use: true,
      collect_shipping: false,
      currency,
      amount_in_cents: amountInCents,
      redirect_url: input.returnUrl,
      customer_data: { customer_email: input.customerEmail },
      reference,
      signature,
    };
  }
}

function readPath(source: Record<string, unknown>, property: string): string {
  const path = property.replace(/^transaction\./, '').split('.');
  let current: unknown = source.transaction ?? source;
  for (const key of path) {
    if (!current || typeof current !== 'object') return '';
    current = (current as Record<string, unknown>)[key];
  }
  return asText(current);
}

function centsToAmount(value: unknown): number | null {
  const cents = Number(asText(value));
  if (!Number.isFinite(cents) || cents <= 0) return null;
  return cents / 100;
}

function asText(value: unknown): string {
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return String(value);
  }
  return '';
}
