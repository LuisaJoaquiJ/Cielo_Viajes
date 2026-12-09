/* PrismaClient se instancia con require() y el servicio queda sin tipos. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, PaymentStatus, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DocumentBooking, DocumentKind } from './document-booking';
import { renderContractPdf } from './templates/contract.template';
import { renderItineraryPdf } from './templates/itinerary.template';

type Actor = { id: string; role: Role };

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(bookingId: string, actor: Actor, kind: DocumentKind) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        passengers: true,
        payment: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
          },
        },
        trip: {
          include: {
            destination: { select: { name: true, country: true, city: true } },
            itinerary: { orderBy: { day: 'asc' } },
          },
        },
      },
    });

    if (!booking) throw new NotFoundException('Reserva no encontrada');
    this.assertCanDownload(booking, actor);

    const document = toDocumentBooking(booking);
    const buffer =
      kind === 'contract'
        ? await renderContractPdf(document)
        : await renderItineraryPdf(document);
    const prefix = kind === 'contract' ? 'contrato' : 'itinerario';

    return {
      buffer,
      filename: `${prefix}-${booking.bookingCode}.pdf`,
    };
  }

  assertCanDownload(
    booking: {
      userId: string;
      status: BookingStatus;
      payment: { status: PaymentStatus } | null;
    },
    actor: Actor,
  ) {
    if (actor.role === Role.CLIENT && booking.userId !== actor.id) {
      throw new ForbiddenException(
        'No puedes descargar los documentos de esta reserva',
      );
    }
    if (
      actor.role !== Role.CLIENT &&
      actor.role !== Role.AGENT &&
      actor.role !== Role.ADMIN
    ) {
      throw new ForbiddenException(
        'No puedes descargar los documentos de esta reserva',
      );
    }

    const paid =
      (booking.status === BookingStatus.CONFIRMED ||
        booking.status === BookingStatus.COMPLETED) &&
      booking.payment?.status === PaymentStatus.APPROVED;
    if (!paid) {
      throw new ForbiddenException(
        'Los documentos solo están disponibles cuando la reserva está PAGADA',
      );
    }
  }
}

function toDocumentBooking(booking: {
  bookingCode: string;
  totalAmount: { toString(): string } | number | string;
  specialRequests: string | null;
  confirmedAt: Date | null;
  createdAt: Date;
  user: DocumentBooking['user'];
  passengers: DocumentBooking['passengers'];
  trip: DocumentBooking['trip'] & {
    destination: DocumentBooking['trip']['destination'];
  };
}): DocumentBooking {
  return {
    bookingCode: booking.bookingCode,
    totalAmount: booking.totalAmount.toString(),
    specialRequests: booking.specialRequests,
    confirmedAt: booking.confirmedAt,
    createdAt: booking.createdAt,
    user: booking.user,
    passengers: booking.passengers,
    trip: booking.trip,
  };
}
