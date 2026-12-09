import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { BookingStatus, PassengerType, PaymentStatus, Prisma, Role, TripStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';

const BOOKING_INCLUDE = {
  trip: {
    include: {
      destination: { select: { name: true, country: true, city: true } },
    },
  },
  passengers: true,
  payment: true,
  user: { select: { id: true, firstName: true, lastName: true, email: true } },
};

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(page = 1, limit = 10, status?: BookingStatus) {
    const skip = (page - 1) * limit;
    const where = {
      ...(status && { status }),
    };

    const [bookings, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        include: BOOKING_INCLUDE,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.booking.count({ where }),
    ]);

    return {
      bookings,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findByUser(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: BOOKING_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: BOOKING_INCLUDE,
    });
    if (!booking) throw new NotFoundException('Reserva no encontrada');
    return booking;
  }

  async findOneForActor(id: string, userId: string, role: Role) {
    const booking = await this.findOne(id);
    if (role === Role.CLIENT && booking.userId !== userId) {
      throw new ForbiddenException('No puedes ver esta reserva');
    }
    return booking;
  }

  async create(userId: string, userRole: Role, dto: CreateBookingDto) {
  // Si es agente/admin y manda clientUserId, la reserva va a nombre del cliente
  const finalUserId =
    (userRole === Role.AGENT || userRole === Role.ADMIN) && dto.clientUserId
      ? dto.clientUserId
      : userId;

  // Verificar que el cliente existe si se especificó
  if (dto.clientUserId) {
    const client = await this.prisma.user.findUnique({ where: { id: dto.clientUserId } });
    if (!client) throw new NotFoundException('Cliente no encontrado');
  }

  const trip = await this.prisma.trip.findFirst({
    where: { id: dto.tripId, deletedAt: null },
  });

  if (!trip) throw new NotFoundException('Viaje no encontrado');
  if (trip.status !== TripStatus.PUBLISHED) {
    throw new BadRequestException('Este viaje no está disponible');
  }

  const availableSeats = trip.capacity - trip.bookedSeats;
  if (dto.passengers.length > availableSeats) {
    throw new BadRequestException(`Solo quedan ${availableSeats} cupos disponibles`);
  }

  const adults = dto.passengers.filter(
    (p) => p.type === PassengerType.ADULT || p.type === PassengerType.INFANT,
  );
  const children = dto.passengers.filter((p) => p.type === PassengerType.CHILD);

  const totalAmount =
    adults.length * Number(trip.price) +
    children.length * Number(trip.priceChild ?? trip.price);

  const booking = await this.prisma.booking.create({
    data: {
      userId: finalUserId,
      tripId: dto.tripId,
      totalAmount,
      specialRequests: dto.specialRequests,
      passengers: {
        create: dto.passengers.map((p) => ({
          ...p,
          birthDate: new Date(p.birthDate),
        })),
      },
    },
    include: BOOKING_INCLUDE,
  });

  return booking;
}
  async update(
    id: string,
    dto: UpdateBookingDto,
    userId: string,
    userRole: Role,
  ) {
    const booking = await this.findOne(id);

    if (userRole === Role.CLIENT && booking.userId !== userId) {
      throw new ForbiddenException('No puedes modificar esta reserva');
    }

    if (userRole === Role.CLIENT && dto.status !== undefined) {
      throw new ForbiddenException('No puedes cambiar el estado de la reserva');
    }

    return this.persistBookingUpdate(id, dto);
  }

  async cancel(id: string, userId: string, reason?: string) {
    const booking = await this.findOne(id);

    if (booking.userId !== userId) {
      throw new ForbiddenException('No puedes cancelar esta reserva');
    }

    if (
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.COMPLETED
    ) {
      throw new BadRequestException(
        `No se puede cancelar una reserva en estado ${booking.status}`,
      );
    }

    return this.persistBookingUpdate(id, {
      status: BookingStatus.CANCELLED,
      cancellationReason: reason,
    });
  }

  private async persistBookingUpdate(id: string, dto: UpdateBookingDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT id FROM bookings WHERE id = CAST(${id} AS uuid) FOR UPDATE`,
      );
      const current = await tx.booking.findUnique({
        where: { id },
        include: { passengers: true, payment: true },
      });
      if (!current) throw new NotFoundException('Reserva no encontrada');

      const data: {
        notes?: string;
        cancellationReason?: string;
        status?: BookingStatus;
        confirmedAt?: Date;
        cancelledAt?: Date;
      } = {};

      if (dto.notes !== undefined) data.notes = dto.notes;
      if (dto.cancellationReason !== undefined) {
        data.cancellationReason = dto.cancellationReason;
      }

      if (dto.status && dto.status !== current.status) {
        if (dto.status === BookingStatus.CONFIRMED) {
          if (current.payment?.status !== PaymentStatus.APPROVED) {
            throw new BadRequestException(
              'Solo se puede confirmar una reserva con el pago aprobado',
            );
          }
          data.status = BookingStatus.CONFIRMED;
          data.confirmedAt = new Date();
          await tx.trip.update({
            where: { id: current.tripId },
            data: { bookedSeats: { increment: current.passengers.length } },
          });
        } else if (dto.status === BookingStatus.CANCELLED) {
          data.status = BookingStatus.CANCELLED;
          data.cancelledAt = new Date();
          if (current.status === BookingStatus.CONFIRMED) {
            await this.releaseSeats(tx, current.tripId, current.passengers.length);
          }
        } else {
          data.status = dto.status;
        }
      }

      return tx.booking.update({
        where: { id },
        data,
        include: BOOKING_INCLUDE,
      });
    });
  }

  private async releaseSeats(tx: Prisma.TransactionClient, tripId: string, count: number) {
    await tx.$executeRaw(
      Prisma.sql`UPDATE trips SET "bookedSeats" = GREATEST(0, "bookedSeats" - ${count}) WHERE id = CAST(${tripId} AS uuid)`,
    );
  }
}
