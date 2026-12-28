import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard Gerencial (10 KPIs & Drill-Downs)')
@ApiBearerAuth()
@Controller('dashboard')
@Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.AUDITOR)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('kpis')
  @ApiOperation({ summary: 'Obtener los 10 KPIs gerenciales (8 negocio + 2 IoT) con caché Redis' })
  async getKpis(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.dashboardService.getKpis(user, siteId);
  }

  @Get('drilldown/sales')
  @ApiOperation({ summary: 'Drill-down 1: Ventas por Sede -> Categoría -> Lote' })
  async getSalesDrilldown(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.dashboardService.getSalesDrilldown(user, siteId);
  }

  @Get('drilldown/shrinkage')
  @ApiOperation({ summary: 'Drill-down 2: Mermas / Cuarentena -> Bóveda -> Excursión IoT' })
  async getShrinkageDrilldown(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.dashboardService.getShrinkageDrilldown(user, siteId);
  }

  @Get('drilldown/procurement')
  @ApiOperation({ summary: 'Drill-down 3: Compras OC -> Estado -> Proveedor' })
  async getProcurementDrilldown(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.dashboardService.getProcurementDrilldown(user, siteId);
  }
}
