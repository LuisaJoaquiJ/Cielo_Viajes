import { Controller, Post, Get, Patch, Body, Param, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Public()
  @Post()
  create(@Body() dto: CreateLeadDto) {
    return this.leadsService.create(dto);
  }

  // ✅ ruta que faltaba — usada por leadsApi.list
  @Get()
  @Roles(Role.ADMIN)
  list(
    @Query('page')   page:   string = '1',
    @Query('limit')  limit:  string = '10',
    @Query('status') status?: string,
  ) {
    return this.leadsService.adminList({
      page:   Number(page),
      limit:  Number(limit),
      status,
    });
  }

  // ruta admin — usada por leadsApi.adminList
  @Get('admin/all')
  @Roles(Role.ADMIN)
  adminList(
    @Query('page')   page:   string = '1',
    @Query('limit')  limit:  string = '10',
    @Query('status') status?: string,
  ) {
    return this.leadsService.adminList({
      page:   Number(page),
      limit:  Number(limit),
      status,
    });
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  updateStatus(@Param('id') id: string, @Body() body: { status: string }) {
  return this.leadsService.updateStatus(id, body.status);
}
}