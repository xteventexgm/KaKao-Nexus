import { Controller, Get, Param, Patch, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AlertSeverity, AlertStatus, Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { AlertsService } from './alerts.service';

@ApiTags('Alerts (IoT & Security)')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar alertas IoT/biométricas (todos los roles, filtrado por sede)' })
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('site_id') siteId?: string,
    @Query('status') status?: AlertStatus,
    @Query('severity') severity?: AlertSeverity,
    @Query('rule_code') ruleCode?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.alertsService.findAll(user, {
      siteId,
      status,
      severity,
      ruleCode,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Patch(':id/acknowledge')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.OPERADOR_BODEGA)
  @ApiOperation({ summary: 'Reconocer alerta, auditar y emitir WS/SSE alert.acknowledged' })
  async acknowledge(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.alertsService.acknowledge(id, actor, req.ip, req.traceId);
  }
}
