import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
  ForbiddenException,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';
import { Role } from '@prisma/client';

@Controller('payments')
@UseGuards(RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) { }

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

  // Iniciar proceso de pago
  @Post('initiate')
  @Roles(Role.CLIENT, Role.AGENT, Role.ADMIN)
  initiate(
    @CurrentUser() user: any,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentsService.initiate(user.id, dto, user.role);
  }

  // No hay proveedor de pagos conectado. Aceptar este cuerpo confirmaría reservas sin cobrar.
  @Post('webhook')
  webhook() {
    throw new ForbiddenException(
      'El webhook de pagos está deshabilitado hasta integrar un proveedor que firme las notificaciones.',
    );
  }

  // Admin: reembolsar
  @Patch(':id/refund')
  @Roles(Role.ADMIN)
  refund(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentsService.refund(id);
  }
}
