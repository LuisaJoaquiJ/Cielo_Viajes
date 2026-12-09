import { createHmac } from 'crypto';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BookingStatus, PaymentStatus, Role } from '@prisma/client';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentProviderRegistry } from './providers/payment-provider.registry';

describe('Pagos', () => {
  const flags = {
    provider: 'manual',
    simulationEnabled: false,
  };
  const config = {
    get: (key: string) => {
      if (key === 'payments.provider') return flags.provider;
      if (key === 'payments.simulationEnabled') return flags.simulationEnabled;
      if (key === 'payments.webhookSecret') return 'hook-secret';
      if (key === 'payments.frontendUrl') return 'http://localhost:3000';
      return undefined;
    },
  };
  const registry = new PaymentProviderRegistry(config as never);

  function makeTx() {
    const state = {
      paymentStatus: PaymentStatus.PENDING as PaymentStatus,
      bookingStatus: BookingStatus.PENDING as BookingStatus,
    };
    return {
      state,
      $queryRaw: jest.fn(),
      payment: {
        findUnique: jest.fn(() => ({
          id: 'pay-1',
          bookingId: 'b1',
          status: state.paymentStatus,
        })),
        update: jest.fn(({ data }: { data: { status: PaymentStatus } }) => {
          state.paymentStatus = data.status;
          return { id: 'pay-1', ...data };
        }),
      },
      booking: {
        findUnique: jest.fn(() => ({
          id: 'b1',
          status: state.bookingStatus,
          tripId: 't1',
          passengers: [{ id: 'p1' }, { id: 'p2' }],
        })),
        update: jest.fn(({ data }: { data: { status: BookingStatus } }) => {
          state.bookingStatus = data.status;
          return { id: 'b1', ...data };
        }),
      },
      trip: {
        findUnique: jest.fn(() => ({
          id: 't1',
          capacity: 10,
          bookedSeats: 1,
        })),
        update: jest.fn(),
      },
      paymentEvent: { create: jest.fn() },
    };
  }

  const prisma = {
    booking: { findUnique: jest.fn() },
    payment: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const service = new PaymentsService(
    prisma as never,
    config as never,
    registry,
  );
  let tx = makeTx();

  beforeEach(() => {
    jest.clearAllMocks();
    flags.provider = 'manual';
    flags.simulationEnabled = false;
    tx = makeTx();
    prisma.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (client: typeof tx) => unknown)(tx);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });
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

  it('un admin puede aprobar el pago pendiente y la reserva pasa a pagada una sola vez', async () => {
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: 'PENDING',
      totalAmount: 1000,
      bookingCode: 'abc',
      payment: { id: 'pay-1', status: PaymentStatus.PENDING, method: 'CASH' },
    });

    const result = await service.initiate(
      'admin-1',
      { bookingId: 'b1' },
      Role.ADMIN,
    );

    expect(result.payment).toMatchObject({ status: PaymentStatus.APPROVED });
    expect(prisma.payment.create).not.toHaveBeenCalled();
    expect(tx.booking.update).toHaveBeenCalledTimes(1);
    const bookingUpdate = tx.booking.update.mock.calls[0]?.[0];
    expect(bookingUpdate.data.status).toBe(BookingStatus.CONFIRMED);
    expect(tx.trip.update).toHaveBeenCalledTimes(1);
    expect(tx.trip.update).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { bookedSeats: { increment: 2 } },
    });
  });

  it('aprobar de nuevo el mismo pago no vuelve a sumar cupos', async () => {
    await service.markPaymentApproved({ paymentId: 'pay-1' });
    await service.markPaymentApproved({ paymentId: 'pay-1' });

    expect(tx.trip.update).toHaveBeenCalledTimes(1);
    expect(tx.booking.update).toHaveBeenCalledTimes(1);
  });

  it('un agente no aprueba un pago que ya estaba pendiente', async () => {
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: 'PENDING',
      payment: { id: 'pay-1', status: PaymentStatus.PENDING },
    });

    await service.initiate('agent-1', { bookingId: 'b1' }, Role.AGENT);

    expect(prisma.payment.update).not.toHaveBeenCalled();
    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  it('la simulacion esta bloqueada si la bandera esta apagada', async () => {
    await expect(
      service.simulateForBooking({ id: 'client-1', role: Role.CLIENT }, 'b1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.booking.findUnique).not.toHaveBeenCalled();
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });

  it('la simulacion sigue bloqueada si el proveedor no es simulated', async () => {
    flags.provider = 'manual';
    flags.simulationEnabled = true;

    await expect(
      service.simulateForBooking({ id: 'client-1', role: Role.CLIENT }, 'b1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('otro cliente no puede simular el pago aunque la bandera este activa', async () => {
    flags.provider = 'simulated';
    flags.simulationEnabled = true;
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: BookingStatus.PENDING,
      payment: null,
      bookingCode: 'abc',
      totalAmount: 1000,
    });

    await expect(
      service.simulateForBooking({ id: 'otro', role: Role.CLIENT }, 'b1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });

  it('el titular simula el pago y la reserva pasa de pendiente a pagada', async () => {
    flags.provider = 'simulated';
    flags.simulationEnabled = true;
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: BookingStatus.PENDING,
      payment: null,
      bookingCode: 'abc',
      totalAmount: 1000,
    });
    prisma.payment.create.mockImplementation(
      ({ data }: { data: { status: PaymentStatus } }) => ({
        id: 'pay-1',
        ...data,
      }),
    );

    const result = await service.simulateForBooking(
      { id: 'client-1', role: Role.CLIENT },
      'b1',
    );

    expect(result.payment).toMatchObject({ status: PaymentStatus.APPROVED });
    expect(result.simulation).toBe(true);
    expect(tx.booking.update.mock.calls[0]?.[0].data.status).toBe(
      BookingStatus.CONFIRMED,
    );
    expect(tx.trip.update).toHaveBeenCalledTimes(1);
  });

  it('no confirma una reserva que ya fue cancelada', async () => {
    tx.state.bookingStatus = BookingStatus.CANCELLED;

    await expect(
      service.markPaymentApproved({ paymentId: 'pay-1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.booking.update).not.toHaveBeenCalled();
    expect(tx.trip.update).not.toHaveBeenCalled();
  });

  it('un rechazo no pisa un pago que ya estaba aprobado', async () => {
    flags.provider = 'simulated';
    flags.simulationEnabled = true;
    tx.state.paymentStatus = PaymentStatus.APPROVED;
    prisma.payment.findFirst.mockResolvedValue({
      id: 'pay-1',
      status: PaymentStatus.PENDING,
      externalReference: 'CIELO-abc',
    });
    const payload = {
      id: 'evt-reject',
      externalReference: 'CIELO-abc',
      externalId: 'sim_abc',
      status: 'REJECTED',
    };
    const raw = Buffer.from(JSON.stringify(payload));
    const signature = createHmac('sha256', 'hook-secret')
      .update(raw)
      .digest('hex');

    await service.handleProviderWebhook(
      'simulated',
      payload,
      { 'x-payment-signature': signature },
      raw,
    );

    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  it('acepta el id de la transacción aunque el checkout haya guardado el del link', async () => {
    flags.provider = 'simulated';
    flags.simulationEnabled = true;
    prisma.payment.findFirst.mockResolvedValue({
      id: 'pay-1',
      status: PaymentStatus.PENDING,
      externalReference: 'CIELO-abc',
      externalId: 'link-1',
      amount: 1000,
    });
    const payload = {
      id: 'evt-ok',
      externalReference: 'CIELO-abc',
      externalId: 'tx-9',
      status: 'APPROVED',
    };
    const raw = Buffer.from(JSON.stringify(payload));
    const signature = createHmac('sha256', 'hook-secret')
      .update(raw)
      .digest('hex');

    await expect(
      service.handleProviderWebhook(
        'simulated',
        payload,
        { 'x-payment-signature': signature },
        raw,
      ),
    ).resolves.toMatchObject({ approved: true });
  });

  it('un pago pendiente de wompi vuelve a abrir el checkout', async () => {
    flags.provider = 'wompi';
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: BookingStatus.PENDING,
      bookingCode: 'abc',
      totalAmount: 1000,
      payment: { id: 'pay-1', status: PaymentStatus.PENDING },
      user: { email: 'ana@example.com' },
    });

    await expect(
      service.initiate('client-1', { bookingId: 'b1' }, Role.CLIENT),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });

  it('no guarda un externalId que mande el cliente', async () => {
    prisma.booking.findUnique.mockResolvedValue({
      id: 'b1',
      userId: 'client-1',
      status: 'PENDING',
      payment: null,
      totalAmount: 5000000,
      bookingCode: 'cara',
    });
    let saved: { externalId?: string; externalReference?: string } | undefined;
    prisma.payment.create.mockImplementation(
      ({
        data,
      }: {
        data: { externalId?: string; externalReference?: string };
      }) => {
        saved = data;
        return data;
      },
    );

    await service.initiate(
      'client-1',
      { bookingId: 'b1', externalId: 'tx-barata' } as never,
      Role.CLIENT,
    );

    expect(saved?.externalId).toBeUndefined();
    expect(saved?.externalReference).toBe('CIELO-cara');
  });

  it('el webhook generico no cambia ningun pago', () => {
    const controller = new PaymentsController(service);
    expect(() => controller.webhook()).toThrow(ForbiddenException);
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });
});
