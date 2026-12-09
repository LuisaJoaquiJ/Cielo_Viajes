import { ForbiddenException } from '@nestjs/common';
import {
  CreateCheckoutInput,
  CreateCheckoutResult,
  NormalizedPaymentEvent,
  PaymentProviderPort,
  WebhookRequest,
} from './payment-provider.interface';

/** Sin pasarela: el pago queda pendiente hasta que un admin lo registre. */
export class ManualPaymentProvider implements PaymentProviderPort {
  readonly name = 'manual' as const;

  createCheckout(_input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    return Promise.resolve({
      provider: this.name,
      externalId: null,
      redirectUrl: null,
      mode: 'manual',
    });
  }

  verifyWebhook(_request: WebhookRequest): NormalizedPaymentEvent {
    throw new ForbiddenException(
      'El proveedor manual no recibe webhooks. Registra el pago desde el panel de administración.',
    );
  }
}
