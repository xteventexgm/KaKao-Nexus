import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { IotBridgeService } from './iot-bridge.service';

@ApiTags('AI Tools (Verified RBAC)')
@ApiBearerAuth()
@Controller('ai-tools')
@Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.AUDITOR)
export class AiToolsController {
  constructor(private readonly iotBridgeService: IotBridgeService) {}

  @Get('kpis')
  @ApiOperation({ summary: 'Tool IA: KPIs gerenciales verificados con bloque source' })
  async getKpis(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.iotBridgeService.getAiKpis(user, siteId);
  }

  @Get('vault-status')
  @ApiOperation({ summary: 'Tool IA: estado de bóvedas y dispositivos IoT filtrado por sede' })
  async getVaultStatus(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.iotBridgeService.getAiVaultStatus(user, siteId);
  }

  @Get('quarantined-batches')
  @ApiOperation({ summary: 'Tool IA: lotes actualmente en CUARENTENA_CALIDAD' })
  async getQuarantinedBatches(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.iotBridgeService.getAiQuarantinedBatches(user, siteId);
  }

  @Get('forecast')
  @ApiOperation({ summary: 'Tool IA: sugerencias de reposición y estado de pronóstico 14 días' })
  async getForecast(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.iotBridgeService.getAiForecast(user, siteId);
  }

  @Get('biometric-alerts')
  @ApiOperation({ summary: 'Tool IA: alertas biométricas recientes (R-BIO-02 / R-BIO-03)' })
  async getBiometricAlerts(@CurrentUser() user: AuthUser, @Query('site_id') siteId?: string) {
    return this.iotBridgeService.getAiBiometricAlerts(user, siteId);
  }
}
