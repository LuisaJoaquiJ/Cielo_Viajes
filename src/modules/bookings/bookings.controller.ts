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
  Res,
  StreamableFile,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { BookingsService } from './bookings.service';
import { DocumentsService } from '../documents/documents.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ParseUUIDPipe } from '../../common/pipes/parse-uuid.pipe';
import { BookingStatus, Role } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'; // ajusta el path

class CancelBookingDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard) // ← los dos a nivel de clase, en ese orden
export class BookingsController {
  constructor(
    private readonly bookingsService: BookingsService,
    private readonly documentsService: DocumentsService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.AGENT)
  findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('status') status?: BookingStatus,
  ) {
    return this.bookingsService.findAll(page, limit, status);
  }

  @Get('my')
  findMyBookings(@CurrentUser('id') userId: string) {
    return this.bookingsService.findByUser(userId);
  }

  @Get(':id/documents/:kind')
  async downloadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind') kind: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (kind !== 'itinerary' && kind !== 'contract') {
      throw new NotFoundException('Documento no encontrado');
    }
    const file = await this.documentsService.generate(
      id,
      { id: userId, role },
      kind,
    );
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename}"`,
    );
    return new StreamableFile(file.buffer);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
  ) {
    return this.bookingsService.findOneForActor(id, userId, role);
  }

  @Post()
  @Roles(Role.ADMIN, Role.AGENT, Role.CLIENT) // sin @UseGuards extra
  create(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.create(userId, role, dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.AGENT, Role.CLIENT)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBookingDto,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
  ) {
    return this.bookingsService.update(id, dto, userId, role);
  }

  @Patch(':id/cancel')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancel(id, userId, dto.reason);
  }
}
