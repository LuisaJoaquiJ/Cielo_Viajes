import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  BookingStatus,
  PassengerType,
  PaymentStatus,
  Role,
} from '@prisma/client';
import { BookingsService } from './bookings.service';

const booking = {
  id: 'b1',
  userId: 'client-1',
  tripId: 't1',
  status: BookingStatus.PENDING,
  passengers: [{ id: 'p1' }, { id: 'p2' }],
  payment: null as { status: PaymentStatus } | null,
};

describe('BookingsService reglas de estado y cupos', () => {
  const tx = {
    booking: { findUnique: jest.fn(), update: jest.fn() },
    trip: { findUnique: jest.fn(), update: jest.fn() },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };
  const prisma = {
    booking: { findUnique: jest.fn(), create: jest.fn() },
    trip: { findFirst: jest.fn() },
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const service = new BookingsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
    );
    tx.booking.update.mockImplementation(({ data }: { data: object }) => data);
  });

  it('un cliente no puede cambiar el estado', async () => {
    prisma.booking.findUnique.mockResolvedValue({ ...booking });

    await expect(
      service.update(
        'b1',
        { status: BookingStatus.CONFIRMED },
        'client-1',
        Role.CLIENT,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('no confirma sin pago aprobado y no suma cupos', async () => {
    prisma.booking.findUnique.mockResolvedValue({ ...booking });
    tx.booking.findUnique.mockResolvedValue({ ...booking, payment: null });

    await expect(
      service.update(
        'b1',
        { status: BookingStatus.CONFIRMED },
        'admin-1',
        Role.ADMIN,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.trip.update).not.toHaveBeenCalled();
  });

  it('confirma una sola vez cuando el pago esta aprobado', async () => {
    const approved = {
      ...booking,
      payment: { status: PaymentStatus.APPROVED },
    };
    prisma.booking.findUnique.mockResolvedValue(approved);
    tx.booking.findUnique
      .mockResolvedValueOnce(approved)
      .mockResolvedValueOnce({ ...approved, status: BookingStatus.CONFIRMED });

    await service.update(
      'b1',
      { status: BookingStatus.CONFIRMED },
      'admin-1',
      Role.ADMIN,
    );
    await service.update(
      'b1',
      { status: BookingStatus.CONFIRMED },
      'admin-1',
      Role.ADMIN,
    );

    expect(tx.trip.update).toHaveBeenCalledTimes(1);
    expect(tx.trip.update).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { bookedSeats: { increment: 2 } },
    });
  });

  it('al cancelar una reserva confirmada libera los cupos una sola vez', async () => {
    const confirmed = {
      ...booking,
      status: BookingStatus.CONFIRMED,
      payment: { status: PaymentStatus.APPROVED },
    };
    prisma.booking.findUnique.mockResolvedValue(confirmed);
    tx.booking.findUnique
      .mockResolvedValueOnce(confirmed)
      .mockResolvedValueOnce({ ...confirmed, status: BookingStatus.CANCELLED });

    await service.cancel('b1', 'client-1', 'cambio de planes');
    await service.update(
      'b1',
      { status: BookingStatus.CANCELLED },
      'admin-1',
      Role.ADMIN,
    );

    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.trip.update).not.toHaveBeenCalled();
  });

  it('calcula el total en el servidor y guarda la reserva pendiente', async () => {
    prisma.trip.findFirst.mockResolvedValue({
      id: 't1',
      status: 'PUBLISHED',
      capacity: 10,
      bookedSeats: 0,
      price: 1000000,
      priceChild: 600000,
    });
    prisma.booking.create.mockImplementation(
      ({ data }: { data: object }) => data,
    );

    await service.create('client-1', Role.CLIENT, {
      tripId: 't1',
      totalAmount: 1,
      passengers: [
        {
          firstName: 'Ana',
          lastName: 'Perez',
          documentType: 'CC',
          documentNumber: '123456789',
          birthDate: '1992-04-01',
          type: PassengerType.ADULT,
          email: 'ana@example.com',
          phone: '3001234567',
        },
        {
          firstName: 'Lia',
          lastName: 'Perez',
          documentType: 'TI',
          documentNumber: '1099887766',
          birthDate: '2016-03-03',
          type: PassengerType.CHILD,
        },
      ],
    } as never);

    const created = prisma.booking.create.mock.calls[0] as
      | [{ data: { totalAmount: number; status: BookingStatus } }]
      | undefined;
    expect(created?.[0].data.totalAmount).toBe(1600000);
    expect(created?.[0].data.status).toBe(BookingStatus.PENDING);
  });

  it('rechaza un documento provisional', async () => {
    prisma.trip.findFirst.mockResolvedValue({
      id: 't1',
      status: 'PUBLISHED',
      capacity: 10,
      bookedSeats: 0,
      price: 1000000,
      priceChild: 600000,
    });

    await expect(
      service.create('client-1', Role.CLIENT, {
        tripId: 't1',
        passengers: [
          {
            firstName: 'Ana',
            lastName: 'Perez',
            documentType: 'CC',
            documentNumber: 'PENDIENTE-1',
            birthDate: '1992-04-01',
            type: PassengerType.ADULT,
            email: 'ana@example.com',
            phone: '3001234567',
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.booking.create).not.toHaveBeenCalled();
  });

  it('un cliente no puede leer la reserva de otra persona', async () => {
    prisma.booking.findUnique.mockResolvedValue({ ...booking });

    await expect(
      service.findOneForActor('b1', 'otro', Role.CLIENT),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
