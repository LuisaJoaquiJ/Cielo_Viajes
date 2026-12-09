import { ForbiddenException } from '@nestjs/common';
import { PaymentStatus, Role } from '@prisma/client';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

describe('Pagos', () => {
  const prisma = {
    booking: { findUnique: jest.fn() },
    payment: { create: jest.fn(), findUnique: jest.fn() },
  };
  const service = new PaymentsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('un agente no deja el pago aprobado', async () => {
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: 'PENDING',
      payment: null,
      totalAmount: 1000,
      bookingCode: 'abc',
    });
    prisma.payment.create.mockImplementation(
      ({ data }: { data: { status: PaymentStatus; paidAt?: Date } }) => data,
    );

    await service.initiate('agent-1', { bookingId: 'b1' }, Role.AGENT);

    const created = prisma.payment.create.mock.calls[0] as
      | [{ data: { status: PaymentStatus; paidAt?: Date } }]
      | undefined;
    expect(created?.[0].data.status).toBe(PaymentStatus.PENDING);
    expect(created?.[0].data.paidAt).toBeUndefined();
  });

  it('el dueno ve su pago y otro cliente no', async () => {
    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay-1',
      userId: 'client-1',
    });

    await expect(
      service.findOneForActor('pay-1', 'client-1', Role.CLIENT),
    ).resolves.toMatchObject({
      id: 'pay-1',
    });
    await expect(
      service.findOneForActor('pay-1', 'otro', Role.CLIENT),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('el webhook no cambia ningun pago', () => {
    const controller = new PaymentsController(service);
    expect(() => controller.webhook()).toThrow(ForbiddenException);
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });
});
