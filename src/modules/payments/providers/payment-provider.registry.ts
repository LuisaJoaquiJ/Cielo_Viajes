import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ManualPaymentProvider } from './manual.provider';
import { MercadoPagoPaymentProvider } from './mercadopago.provider';
import {
  PaymentProviderName,
  PaymentProviderPort,
} from './payment-provider.interface';
import { SimulatedPaymentProvider } from './simulated.provider';
import { WompiPaymentProvider } from './wompi.provider';

@Injectable()
export class PaymentProviderRegistry {
  constructor(private readonly config: ConfigService) {}

  current(): PaymentProviderPort {
    return this.get(this.config.get<string>('payments.provider'));
  }

  get(name?: string): PaymentProviderPort {
    const provider = (name ?? 'manual') as PaymentProviderName;
    switch (provider) {
      case 'simulated':
        return new SimulatedPaymentProvider(this.config);
      case 'wompi':
        return new WompiPaymentProvider(this.config);
      case 'mercadopago':
        return new MercadoPagoPaymentProvider(this.config);
      default:
        return new ManualPaymentProvider();
    }
  }
}
