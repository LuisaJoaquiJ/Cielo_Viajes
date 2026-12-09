import {
  Body,
  Controller,
  DefaultValuePipe,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { SimulatePaymentDto } from './dto/simulate-payment.dto';
import { PaymentsService } from './payments.service';

type SessionUser = { id: string; role: Role };

@Controller('payments')
@UseGuards(RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('config')
  config() {
    return this.paymentsService.checkoutConfig();
  }

  @Get()
  @Roles(Role.ADMIN, Role.AGENT)
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.paymentsService.findAll(page, limit);
  }

  @Get('my')
  findMyPayments(@CurrentUser('id') userId: string) {
    return this.paymentsService.findByUser(userId);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
  ) {
    return this.paymentsService.findOneForActor(id, userId, role);
  }

  @Post('initiate')
  @Roles(Role.CLIENT, Role.AGENT, Role.ADMIN)
  initiate(@CurrentUser() user: SessionUser, @Body() dto: CreatePaymentDto) {
    return this.paymentsService.initiate(user.id, dto, user.role);
  }

  @Post('simulate')
  @Roles(Role.CLIENT, Role.ADMIN)
  simulate(@CurrentUser() user: SessionUser, @Body() dto: SimulatePaymentDto) {
    return this.paymentsService.simulateForBooking(user, dto.bookingId);
  }

  @Public()
  @Post('webhooks/:provider')
  providerWebhook(
    @Param('provider') provider: string,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Req() request: RawBodyRequest<Request>,
  ) {
    return this.paymentsService.handleProviderWebhook(
      provider,
      body,
      headers,
      request.rawBody,
    );
  }

  // No hay un proveedor genérico. Cada pasarela entra por /payments/webhooks/:provider.
  @Post('webhook')
  webhook() {
    throw new ForbiddenException(
      'El webhook de pagos está deshabilitado hasta integrar un proveedor que firme las notificaciones.',
    );
  }

  @Patch(':id/refund')
  @Roles(Role.ADMIN)
  refund(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.refund(id);
  }
}
