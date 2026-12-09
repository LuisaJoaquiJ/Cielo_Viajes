import { IsUUID } from 'class-validator';

export class SimulatePaymentDto {
  @IsUUID()
  bookingId!: string;
}
