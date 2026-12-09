import { ForbiddenException } from '@nestjs/common';
import { BookingStatus, PaymentStatus, Role } from '@prisma/client';

jest.mock('pdfkit', () =>
  jest.fn().mockImplementation(() => {
    const handlers: Record<string, (chunk?: Buffer) => void> = {};
    const doc = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'on') {
            return (event: string, callback: (chunk?: Buffer) => void) => {
              handlers[event] = callback;
              return doc;
            };
          }
          if (prop === 'end') {
            return () => {
              handlers.data?.(Buffer.from('%PDF-1.4'));
              handlers.end?.();
            };
          }
          if (prop === 'page') return { height: 842, width: 595 };
          if (prop === 'y') return 48;
          return () => doc;
        },
      },
    );
    return doc;
  }),
);

import { DocumentsService } from './documents.service';

const paidBooking = {
  id: 'b1',
  userId: 'client-1',
  bookingCode: 'clk-reserva',
  status: BookingStatus.CONFIRMED,
  totalAmount: 1800000,
  specialRequests: 'Sin gluten',
  confirmedAt: new Date('2026-06-01T00:00:00.000Z'),
  createdAt: new Date('2026-05-01T00:00:00.000Z'),
  payment: { status: PaymentStatus.APPROVED },
  user: {
    id: 'client-1',
    firstName: 'Ana',
    lastName: 'Perez',
    email: 'ana@example.com',
    phone: '3001234567',
  },
  passengers: [
    {
      firstName: 'Ana',
      lastName: 'Perez',
      documentType: 'CC',
      documentNumber: '123456789',
      type: 'ADULT',
      email: 'ana@example.com',
      phone: '3001234567',
    },
  ],
  trip: {
    title: 'Caribe en San Andrés',
    description: 'Mar y cayo.',
    departureDate: new Date('2026-07-10T00:00:00.000Z'),
    returnDate: new Date('2026-07-15T00:00:00.000Z'),
    durationDays: 5,
    departureCity: 'Bogotá',
    includes: ['Hotel', 'Desayunos'],
    excludes: ['Vuelos internacionales'],
    highlights: ['Johnny Cay'],
    destination: {
      name: 'San Andrés',
      country: 'Colombia',
      city: 'San Andrés',
    },
    itinerary: [
      {
        day: 1,
        title: 'Llegada',
        description: 'Traslado al hotel.',
        activities: ['Check-in', 'Cena'],
        meals: ['Cena'],
        accommodation: 'Hotel frente al mar',
      },
    ],
  },
};

describe('Descarga de PDF de la reserva', () => {
  const prisma = { booking: { findUnique: jest.fn() } };
  const service = new DocumentsService(prisma as never);
  const owner = { id: 'client-1', role: Role.CLIENT };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('un cliente no descarga la reserva de otra persona', async () => {
    prisma.booking.findUnique.mockResolvedValue(paidBooking);

    await expect(
      service.generate('b1', { id: 'otro', role: Role.CLIENT }, 'itinerary'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('el titular no descarga si la reserva sigue pendiente', async () => {
    prisma.booking.findUnique.mockResolvedValue({
      ...paidBooking,
      status: BookingStatus.PENDING,
      payment: { status: PaymentStatus.PENDING },
    });

    await expect(
      service.generate('b1', owner, 'contract'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('el titular descarga itinerario y contrato cuando está pagada', async () => {
    prisma.booking.findUnique.mockResolvedValue(paidBooking);

    const itinerary = await service.generate('b1', owner, 'itinerary');
    const contract = await service.generate('b1', owner, 'contract');

    expect(itinerary.buffer.subarray(0, 4).toString()).toBe('%PDF');
    expect(itinerary.filename).toBe('itinerario-clk-reserva.pdf');
    expect(contract.buffer.subarray(0, 4).toString()).toBe('%PDF');
    expect(contract.filename).toBe('contrato-clk-reserva.pdf');
  });

  it('el titular descarga aunque el viaje ya figure completado', async () => {
    prisma.booking.findUnique.mockResolvedValue({
      ...paidBooking,
      status: BookingStatus.COMPLETED,
    });

    await expect(
      service.generate('b1', owner, 'contract'),
    ).resolves.toMatchObject({ filename: 'contrato-clk-reserva.pdf' });
  });

  it('un agente y un admin descargan la reserva pagada', async () => {
    prisma.booking.findUnique.mockResolvedValue(paidBooking);

    await expect(
      service.generate('b1', { id: 'agent-1', role: Role.AGENT }, 'itinerary'),
    ).resolves.toMatchObject({ filename: 'itinerario-clk-reserva.pdf' });
    await expect(
      service.generate('b1', { id: 'admin-1', role: Role.ADMIN }, 'contract'),
    ).resolves.toMatchObject({ filename: 'contrato-clk-reserva.pdf' });
  });
});
