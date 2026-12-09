import { timingSafeEqual } from 'crypto';

export type PaymentProviderName =
  | 'manual'
  | 'simulated'
  | 'wompi'
  | 'mercadopago';

export interface CreateCheckoutInput {
  paymentId: string;
  bookingId: string;
  bookingCode: string;
  amount: number;
  currency: string;
  customerEmail: string;
  description: string;
  returnUrl: string;
}

export interface CreateCheckoutResult {
  provider: PaymentProviderName;
  externalId: string | null;
  redirectUrl: string | null;
  mode: 'redirect' | 'simulated' | 'manual';
}

export interface WebhookRequest {
  rawBody: Buffer | undefined;
  headers: Record<string, string | string[] | undefined>;
  payload: unknown;
}

/** Evento ya verificado. El resto del flujo no conoce al proveedor. */
export interface NormalizedPaymentEvent {
  externalId: string;
  externalReference: string;
  /** Monto cobrado según el proveedor. Null si el aviso no lo autentica. */
  amount: number | null;
  providerStatus: string;
  approved: boolean;
  rejected: boolean;
  idempotencyKey: string;
  raw: unknown;
}

/**
 * Puerto de la pasarela. Un proveedor nuevo implementa esta interfaz y se
 * registra en payment-provider.registry.ts. El servicio de pagos no cambia.
 */
export interface PaymentProviderPort {
  readonly name: PaymentProviderName;
  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
  verifyWebhook(
    request: WebhookRequest,
  ): Promise<NormalizedPaymentEvent> | NormalizedPaymentEvent;
}

export function headerValue(
  headers: WebhookRequest['headers'],
  name: string,
): string {
  const target = name.toLowerCase();
  const key = Object.keys(headers).find(
    (item) => item.toLowerCase() === target,
  );
  if (!key) return '';
  const value = headers[key];
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export function timingSafeEqualHex(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
