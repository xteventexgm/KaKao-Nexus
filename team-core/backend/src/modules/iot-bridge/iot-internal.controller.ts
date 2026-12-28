import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { InternalApiKeyGuard } from '../../common/guards/internal-api-key.guard';
import { IotBridgeService } from './iot-bridge.service';

@ApiTags('Internal IoT Bridge')
@ApiSecurity('internal-api-key')
@Public()
@UseGuards(InternalApiKeyGuard)
@Controller('internal')
export class IotInternalController {
  constructor(private readonly iotBridgeService: IotBridgeService) {}

  @Post('iot/quarantine')
  @ApiOperation({ summary: 'Regla R-CLIM-01: cuarentena automática de lotes por excursión climática' })
  async quarantine(@Body() body: unknown, @Req() req: Request & { traceId?: string }) {
    return this.iotBridgeService.handleQuarantine(body, req.traceId);
  }

  @Post('biometric/access')
  @ApiOperation({ summary: 'Regla R-BIO-02: registrar acceso bio-01 y bloquear despachos tras 3 fallos' })
  async biometricAccess(@Body() body: unknown, @Req() req: Request & { traceId?: string }) {
    return this.iotBridgeService.handleBiometricAccess(body, req.traceId);
  }

  @Post('approvals/biometric-sign')
  @ApiOperation({ summary: 'Regla R-BIO-03: firmar aprobación crítica con huella física (valida SoD)' })
  async biometricSign(@Body() body: unknown, @Req() req: Request & { traceId?: string }) {
    return this.iotBridgeService.handleBiometricSign(body, req.traceId);
  }

  @Post('iot/operational-alert')
  @ApiOperation({ summary: 'Regla R-OPS-04: alerta operativa por puerta abierta o nivel bajo en tolva' })
  async operationalAlert(@Body() body: unknown, @Req() req: Request & { traceId?: string }) {
    return this.iotBridgeService.handleOperationalAlert(body, req.traceId);
  }
}
