import { createHmac } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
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
 * Proveedor de prueba. No cobra.
 * El botón del checkout no usa este webhook: llama a PaymentsService.simulateForBooking,
 * que exige la bandera y que quien llama sea el dueño o un admin.
 * Este verifyWebhook existe para que el contrato sea el mismo que Wompi o Mercado Pago.
 */
export class SimulatedPaymentProvider implements PaymentProviderPort {
  readonly name = 'simulated' as const;

  constructor(private readonly config: ConfigService) {}

  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    return Promise.resolve({
      provider: this.name,
      externalId: `sim_${input.paymentId}`,
      redirectUrl: null,
      mode: 'simulated',
    });
  }

  verifyWebhook(request: WebhookRequest): NormalizedPaymentEvent {
    if (!this.simulationEnabled()) {
      throw new ForbiddenException(
        'La simulación de pagos está deshabilitada.',
      );
    }

    const secret = this.config.get<string>('payments.webhookSecret') ?? '';
    if (!secret) {
      throw new ForbiddenException(
        'Falta PAYMENTS_WEBHOOK_SECRET para firmar el webhook simulado.',
      );
    }

    const raw =
      request.rawBody ??
      Buffer.from(
        typeof request.payload === 'string'
          ? request.payload
          : JSON.stringify(request.payload ?? {}),
      );
    const expected = createHmac('sha256', secret).update(raw).digest('hex');
    const received = headerValue(request.headers, 'x-payment-signature');
    if (!timingSafeEqualHex(received, expected)) {
      throw new ForbiddenException('Firma de webhook inválida.');
    }

    const body = (request.payload ?? {}) as {
      id?: string;
      externalId?: string;
      externalReference?: string;
      status?: string;
    };
    const status = (body.status ?? '').toUpperCase();
    const externalReference = body.externalReference ?? '';
    if (!externalReference) {
      throw new ForbiddenException(
        'El webhook simulado debe incluir externalReference.',
      );
    }

    return {
      externalId: body.externalId ?? '',
      externalReference,
      amount: null,
      providerStatus: status,
      approved: status === 'APPROVED',
      rejected: status === 'REJECTED',
      idempotencyKey: body.id ?? `${externalReference}:${status}`,
      raw: request.payload,
    };
  }

  private simulationEnabled(): boolean {
    return (
      this.config.get<string>('payments.provider') === 'simulated' &&
      this.config.get<boolean>('payments.simulationEnabled') === true
    );
  }
}
