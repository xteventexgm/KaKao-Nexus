import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CrmService } from './crm.service';
import {
  CreateCustomerDto,
  CreateLeadDto,
  CreateOpportunityDto,
  UpdateOpportunityDto,
} from './dto/crm.dto';

@ApiTags('CRM 360')
@ApiBearerAuth()
@Controller('crm')
@Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN, Role.AUDITOR)
export class CrmController {
  constructor(private readonly crmService: CrmService) {}

  @Get('customers')
  @ApiOperation({ summary: 'Listar clientes B2B/B2C filtrados por sede' })
  async listCustomers(@CurrentUser() user: AuthUser) {
    return this.crmService.listCustomers(user);
  }

  @Post('customers')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL)
  @ApiOperation({ summary: 'Crear cliente B2B/B2C' })
  async createCustomer(
    @Body() dto: CreateCustomerDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.crmService.createCustomer(dto, actor, req.ip, req.traceId);
  }

  @Get('customers/:id/360')
  @ApiOperation({ summary: 'Vista CRM 360° (cliente + órdenes ERP + oportunidades + interacciones + documentos)' })
  async getCustomer360(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.crmService.getCustomer360(id, user);
  }

  @Get('leads')
  @ApiOperation({ summary: 'Listar prospectos (leads)' })
  async listLeads(@CurrentUser() user: AuthUser) {
    return this.crmService.listLeads(user);
  }

  @Post('leads')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL)
  @ApiOperation({ summary: 'Registrar prospecto (lead)' })
  async createLead(@Body() dto: CreateLeadDto, @CurrentUser() actor: AuthUser) {
    return this.crmService.createLead(dto, actor);
  }

  @Get('opportunities')
  @ApiOperation({ summary: 'Listar pipeline de oportunidades' })
  async listOpportunities(@CurrentUser() user: AuthUser) {
    return this.crmService.listOpportunities(user);
  }

  @Post('opportunities')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL)
  @ApiOperation({ summary: 'Crear oportunidad comercial' })
  async createOpportunity(@Body() dto: CreateOpportunityDto, @CurrentUser() actor: AuthUser) {
    return this.crmService.createOpportunity(dto, actor);
  }

  @Patch('opportunities/:id')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Actualizar etapa, probabilidad o monto de una oportunidad CRM' })
  async updateOpportunity(
    @Param('id') id: string,
    @Body() dto: UpdateOpportunityDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.crmService.updateOpportunity(id, dto, actor, req.ip, req.traceId);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'Alertas CRM (segmento RIESGO o sin órdenes en 30 días)' })
  async getAlerts(@CurrentUser() user: AuthUser) {
    return this.crmService.getAlerts(user);
  }
}
