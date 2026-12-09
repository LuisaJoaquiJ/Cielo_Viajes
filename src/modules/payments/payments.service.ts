import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  Role,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentProviderRegistry } from './providers/payment-provider.registry';
import { NormalizedPaymentEvent } from './providers/payment-provider.interface';

type Actor = { id: string; role: Role };

type ApprovalInput = {
  paymentId: string;
  method?: PaymentMethod;
  externalId?: string;
  provider?: string;
  gatewayResponse?: Prisma.InputJsonValue;
};

const PAYMENT_LIST_INCLUDE = {
  booking: { select: { bookingCode: true, totalAmount: true } },
  user: { select: { firstName: true, lastName: true, email: true } },
};

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly providers: PaymentProviderRegistry,
  ) {}

  async findAll(page = 1, limit = 10) {
    const skip = (page - 1) * limit;
    const [payments, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        include: PAYMENT_LIST_INCLUDE,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.payment.count(),
    ]);
    return {
      payments,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findByUser(userId: string) {
    return this.prisma.payment.findMany({
      where: { userId },
      include: {
        booking: {
          select: {
            bookingCode: true,
            totalAmount: true,
            trip: { select: { title: true, departureDate: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        booking: true,
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    return payment;
  }

  async findOneForActor(id: string, userId: string, role: Role) {
    const payment = await this.findOne(id);
    if (role === Role.CLIENT && payment.userId !== userId) {
      throw new ForbiddenException('No puedes ver este pago');
    }
    return payment;
  }

  checkoutConfig() {
    return {
      provider: this.providerName(),
      simulationEnabled: this.isSimulationEnabled(),
    };
  }

  async initiate(userId: string, dto: CreatePaymentDto, role?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        payment: true,
        user: { select: { email: true } },
      },
    });

    if (!booking) throw new NotFoundException('Reserva no encontrada');

    const isAdmin = role === Role.ADMIN;
    const isAgent = role === Role.AGENT;
    if (!isAdmin && !isAgent && booking.userId !== userId) {
      throw new ForbiddenException('No puedes pagar esta reserva');
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('No se puede pagar una reserva cancelada');
    }

    const providerName = this.providerName();

    if (booking.payment) {
      if (isAdmin && booking.payment.status === PaymentStatus.PENDING) {
        const approved = await this.markPaymentApproved({
          paymentId: booking.payment.id,
          method: dto.method,
        });
        return this.checkoutResponse(
          approved.payment,
          booking.userId,
          userId,
          role,
          null,
          'Pago registrado.',
        );
      }

      if (
        booking.payment.status === PaymentStatus.PENDING &&
        this.isRedirectProvider(providerName)
      ) {
        const redirectUrl = await this.openProviderCheckout(
          booking,
          booking.payment.id,
          providerName,
        );
        return this.checkoutResponse(
          booking.payment,
          booking.userId,
          userId,
          role,
          redirectUrl,
          'Te estamos llevando al proveedor de pago. La reserva sigue PENDIENTE hasta la confirmación.',
        );
      }

      return this.checkoutResponse(
        booking.payment,
        booking.userId,
        userId,
        role,
        null,
        'Esta reserva ya tiene un pago asociado.',
      );
    }

    const payerUserId = isAdmin || isAgent ? booking.userId : userId;
    const payment = await this.prisma.payment.create({
      data: {
        bookingId: dto.bookingId,
        userId: payerUserId,
        amount: booking.totalAmount,
        method: dto.method,
        externalReference: referenceFor(booking.bookingCode),
        provider: providerName,
        status: PaymentStatus.PENDING,
      },
    });

    if (isAdmin) {
      const approved = await this.markPaymentApproved({
        paymentId: payment.id,
        method: dto.method,
        provider: providerName,
      });
      return this.checkoutResponse(
        approved.payment,
        booking.userId,
        userId,
        role,
        null,
        'Pago registrado.',
      );
    }

    const redirectUrl = this.isRedirectProvider(providerName)
      ? await this.openProviderCheckout(booking, payment.id, providerName)
      : null;

    return this.checkoutResponse(
      payment,
      booking.userId,
      userId,
      role,
      redirectUrl,
      redirectUrl
        ? 'Te estamos llevando al proveedor de pago. La reserva sigue PENDIENTE hasta la confirmación.'
        : 'Pago iniciado. La reserva sigue PENDIENTE hasta que el pago quede aprobado.',
    );
  }

  /**
   * Modo de prueba. Solo con PAYMENTS_PROVIDER=simulated y
   * PAYMENTS_SIMULATION_ENABLED=true, y solo el dueño de la reserva o un admin.
   */
  async simulateForBooking(actor: Actor, bookingId: string) {
    this.assertSimulationEnabled();

    if (actor.role === Role.AGENT) {
      throw new ForbiddenException(
        'Solo el titular de la reserva o un administrador puede simular el pago.',
      );
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payment: true },
    });
    if (!booking) throw new NotFoundException('Reserva no encontrada');
    if (actor.role !== Role.ADMIN && booking.userId !== actor.id) {
      throw new ForbiddenException(
        'Solo el titular de la reserva o un administrador puede simular el pago.',
      );
    }
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('No se puede pagar una reserva cancelada');
    }
    if (booking.payment?.status === PaymentStatus.APPROVED) {
      return {
        payment: booking.payment,
        alreadyProcessed: true,
        simulation: true,
        message: 'Este pago ya estaba aprobado.',
      };
    }

    let paymentId = booking.payment?.id;
    if (!paymentId) {
      try {
        const created = await this.prisma.payment.create({
          data: {
            bookingId: booking.id,
            userId: booking.userId,
            amount: booking.totalAmount,
            currency: 'COP',
            status: PaymentStatus.PENDING,
            provider: 'simulated',
            externalReference: referenceFor(booking.bookingCode),
            externalId: `sim_${booking.bookingCode}`,
          },
        });
        paymentId = created.id;
      } catch (error) {
        if (!isUniqueConflict(error)) throw error;
        const existing = await this.prisma.payment.findUnique({
          where: { bookingId: booking.id },
        });
        if (!existing) throw error;
        if (existing.status === PaymentStatus.APPROVED) {
          return {
            payment: existing,
            alreadyProcessed: true,
            simulation: true,
            message: 'Este pago ya estaba aprobado.',
          };
        }
        paymentId = existing.id;
      }
    }

    const approved = await this.markPaymentApproved({
      paymentId,
      provider: 'simulated',
      externalId: `sim_${booking.bookingCode}`,
      gatewayResponse: {
        provider: 'simulated',
        mode: 'test',
        actorId: actor.id,
      },
    });

    return {
      payment: approved.payment,
      alreadyProcessed: approved.alreadyProcessed,
      simulation: true,
      message: approved.alreadyProcessed
        ? 'Este pago ya estaba aprobado.'
        : 'Pago simulado aprobado (modo de prueba). La reserva quedó PAGADA.',
    };
  }

  /**
   * Webhook de un proveedor. Verifica la firma en el proveedor y, si el pago
   * fue aprobado, usa el mismo método interno que la simulación.
   */
  async handleProviderWebhook(
    providerName: string,
    payload: unknown,
    headers: Record<string, string | string[] | undefined>,
    rawBody?: Buffer,
  ) {
    if (providerName !== this.providerName()) {
      throw new ForbiddenException(
        'Ese proveedor no está activo en este entorno.',
      );
    }

    const event = await this.providers.get(providerName).verifyWebhook({
      rawBody,
      headers,
      payload,
    });

    const payment = await this.findPaymentForEvent(event);
    try {
      return await this.prisma.$transaction(async (tx) => {
        // El FOR UPDATE va antes del insert: el insert del evento toma
        // FOR KEY SHARE sobre el pago por la llave foránea. Si dos webhooks
        // distintos suben ese bloqueo a FOR UPDATE, Postgres los deja en deadlock.
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`,
        );
        await tx.paymentEvent.create({
          data: {
            provider: providerName,
            idempotencyKey: event.idempotencyKey,
            paymentId: payment.id,
            payload: toJson(event.raw),
          },
        });

        if (!event.approved) {
          if (event.rejected) {
            const current = await tx.payment.findUnique({
              where: { id: payment.id },
            });
            if (current?.status === PaymentStatus.PENDING) {
              await tx.payment.update({
                where: { id: payment.id },
                data: {
                  status: PaymentStatus.REJECTED,
                  gatewayResponse: toJson(event.raw),
                },
              });
            }
          }
          return {
            approved: false,
            alreadyProcessed: false,
            paymentId: payment.id,
          };
        }

        const locked = await tx.payment.findUnique({
          where: { id: payment.id },
        });
        if (
          event.amount != null &&
          !sameMoney(locked?.amount, event.amount)
        ) {
          throw new BadRequestException(
            'El monto cobrado no coincide con la reserva.',
          );
        }

        const approved = await this.applyApproval(tx, {
          paymentId: payment.id,
          externalId: event.externalId || undefined,
          provider: providerName,
          gatewayResponse: toJson(event.raw),
        });
        return {
          approved: true,
          alreadyProcessed: approved.alreadyProcessed,
          paymentId: payment.id,
        };
      });
    } catch (error) {
      if (isUniqueConflict(error)) {
        return {
          approved: payment.status === PaymentStatus.APPROVED,
          alreadyProcessed: true,
          paymentId: payment.id,
        };
      }
      throw error;
    }
  }

  /**
   * Único lugar que marca el pago APPROVED y pasa la reserva de PENDIENTE a PAGADA
   * (enum CONFIRMED). Los cupos se suman una sola vez, dentro de la transacción.
   */
  async markPaymentApproved(input: ApprovalInput) {
    return this.prisma.$transaction((tx) => this.applyApproval(tx, input));
  }

  async refund(id: string) {
    const payment = await this.findOne(id);
    if (payment.status !== PaymentStatus.APPROVED) {
      throw new BadRequestException(
        'Solo se pueden reembolsar pagos aprobados',
      );
    }

    return this.prisma.payment.update({
      where: { id },
      data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
    });
  }

  private async applyApproval(
    tx: Prisma.TransactionClient,
    input: ApprovalInput,
  ) {
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM payments WHERE id = ${input.paymentId} FOR UPDATE`,
    );
    const payment = await tx.payment.findUnique({
      where: { id: input.paymentId },
    });
    if (!payment) throw new NotFoundException('Pago no encontrado');

    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM bookings WHERE id = ${payment.bookingId} FOR UPDATE`,
    );
    const booking = await tx.booking.findUnique({
      where: { id: payment.bookingId },
      include: { passengers: true },
    });
    if (!booking) throw new NotFoundException('Reserva no encontrada');

    if (payment.status === PaymentStatus.APPROVED) {
      return { payment, alreadyProcessed: true };
    }
    if (
      payment.status === PaymentStatus.REFUNDED ||
      payment.status === PaymentStatus.REJECTED
    ) {
      throw new BadRequestException('Este pago ya no se puede aprobar.');
    }
    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('No se puede pagar una reserva cancelada');
    }

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.APPROVED,
        paidAt: new Date(),
        ...(input.method ? { method: input.method } : {}),
        ...(input.externalId ? { externalId: input.externalId } : {}),
        ...(input.provider ? { provider: input.provider } : {}),
        ...(input.gatewayResponse
          ? { gatewayResponse: input.gatewayResponse }
          : {}),
      },
    });

    if (booking.status === BookingStatus.PENDING) {
      const seats = booking.passengers.length;
      await tx.$queryRaw(
        Prisma.sql`SELECT id FROM trips WHERE id = ${booking.tripId} FOR UPDATE`,
      );
      const trip = await tx.trip.findUnique({
        where: { id: booking.tripId },
      });
      if (!trip) throw new NotFoundException('Viaje no encontrado');
      if (trip.bookedSeats + seats > trip.capacity) {
        throw new BadRequestException(
          'No hay cupos suficientes para confirmar la reserva',
        );
      }
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CONFIRMED,
          confirmedAt: new Date(),
        },
      });
      await tx.trip.update({
        where: { id: trip.id },
        data: { bookedSeats: { increment: seats } },
      });
    }

    return { payment: updatedPayment, alreadyProcessed: false };
  }

  private async findPaymentForEvent(event: NormalizedPaymentEvent) {
    if (event.externalReference) {
      const payment = await this.prisma.payment.findFirst({
        where: { externalReference: event.externalReference },
      });
      if (!payment) {
        throw new NotFoundException('Pago no encontrado para ese aviso');
      }
      if (
        event.externalId &&
        payment.externalId &&
        payment.externalId !== event.externalId
      ) {
        throw new ForbiddenException(
          'El id del proveedor no coincide con esta reserva.',
        );
      }
      return payment;
    }

    if (!event.externalId) {
      throw new NotFoundException('Pago no encontrado para ese aviso');
    }
    const payment = await this.prisma.payment.findFirst({
      where: { externalId: event.externalId },
    });
    if (!payment) {
      throw new NotFoundException('Pago no encontrado para ese aviso');
    }
    return payment;
  }

  private checkoutResponse(
    payment: { id: string },
    bookingUserId: string,
    actorId: string,
    role: string | undefined,
    redirectUrl: string | null,
    message: string,
  ) {
    const canSimulate =
      this.isSimulationEnabled() &&
      role !== Role.AGENT &&
      (role === Role.ADMIN || bookingUserId === actorId);
    return {
      payment,
      redirectUrl,
      provider: this.providerName(),
      simulationAvailable: canSimulate,
      message,
    };
  }

  private isRedirectProvider(providerName: string) {
    return providerName === 'wompi' || providerName === 'mercadopago';
  }

  private async openProviderCheckout(
    booking: {
      id: string;
      bookingCode: string;
      totalAmount: { toString(): string } | number | string;
      user?: { email: string } | null;
    },
    paymentId: string,
    providerName: string,
  ) {
    const checkout = await this.providers.get(providerName).createCheckout({
      paymentId,
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      amount: Number(booking.totalAmount),
      currency: 'COP',
      customerEmail: booking.user?.email ?? '',
      description: `Reserva ${booking.bookingCode}`,
      returnUrl: `${this.frontendUrl()}/checkout/${booking.id}`,
    });
    if (checkout.externalId) {
      await this.prisma.payment.update({
        where: { id: paymentId },
        data: { externalId: checkout.externalId },
      });
    }
    return checkout.redirectUrl;
  }

  private assertSimulationEnabled() {
    if (!this.isSimulationEnabled()) {
      throw new ForbiddenException(
        'La simulación de pagos está deshabilitada. Hace falta PAYMENTS_PROVIDER=simulated y PAYMENTS_SIMULATION_ENABLED=true, y solo en un entorno de prueba.',
      );
    }
  }

  private isSimulationEnabled() {
    return (
      this.providerName() === 'simulated' &&
      this.config.get<boolean>('payments.simulationEnabled') === true
    );
  }

  private providerName() {
    return this.config.get<string>('payments.provider') ?? 'manual';
  }

  private frontendUrl() {
    return (
      this.config.get<string>('payments.frontendUrl') ?? 'http://localhost:3000'
    );
  }
}

function referenceFor(bookingCode: string) {
  return `CIELO-${bookingCode}`;
}

function sameMoney(stored: unknown, charged: number) {
  const value = Number(stored);
  return Number.isFinite(value) && Math.abs(value - charged) < 0.5;
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
}

function isUniqueConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}
