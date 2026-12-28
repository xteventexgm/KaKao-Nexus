import { Controller, Get, Param, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { SitesService } from './sites.service';

@ApiTags('Sites & Warehouses')
@ApiBearerAuth()
@Controller()
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get('sites')
  @ApiOperation({ summary: 'Listar sedes y bóvedas permitidas para el usuario actual' })
  async listSites(@CurrentUser() user: AuthUser) {
    return this.sitesService.listSites(user);
  }

  @Get('sites/:siteId/warehouses')
  @ApiOperation({ summary: 'Listar bóvedas/bodegas y dispositivos IoT de una sede' })
  async listWarehouses(@Param('siteId') siteId: string, @CurrentUser() user: AuthUser) {
    return this.sitesService.listWarehouses(siteId, user);
  }

  @Patch('warehouses/:id/unblock-dispatch')
  @Roles(Role.GERENTE_GENERAL, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Levantar bloqueo preventivo de despachos en una bóveda' })
  async unblockDispatch(
    @Param('id') warehouseId: string,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.sitesService.unblockDispatch(warehouseId, actor, req.ip, req.traceId);
  }
}
