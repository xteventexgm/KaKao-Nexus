import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CircuitState } from '../ai-proxy/circuit-breaker.service';
import { ChaosService } from './chaos.service';

export class ToggleOutboxFailureDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  enabled!: boolean;
}

export class ToggleAiCircuitDto {
  @ApiProperty({ enum: ['CLOSED', 'OPEN', 'HALF_OPEN'], example: 'OPEN' })
  @IsIn(['CLOSED', 'OPEN', 'HALF_OPEN'])
  state!: CircuitState;
}

@ApiTags('Chaos & Defense Simulator')
@ApiBearerAuth()
@Controller('chaos')
@Roles(Role.SUPER_ADMIN)
export class ChaosController {
  constructor(private readonly chaosService: ChaosService) {}

  @Post('concurrency-test')
  @ApiOperation({ summary: 'Disparar 20 compras simultáneas sobre lote demo (stock = 5 -> 5 éxitos / 15 conflictos)' })
  async concurrencyTest(@CurrentUser() actor: AuthUser) {
    return this.chaosService.runConcurrencyTest(actor, 20);
  }

  @Post('idempotency-test')
  @ApiOperation({ summary: 'Reintentar misma venta con idéntica Idempotency-Key (1 solo kardex)' })
  async idempotencyTest(@CurrentUser() actor: AuthUser) {
    return this.chaosService.runIdempotencyTest(actor);
  }

  @Post('outbox-failure')
  @ApiOperation({ summary: 'Activar o desactivar fallo simulado en consumidor de facturación (DLQ + compensación)' })
  toggleOutbox(@Body() dto: ToggleOutboxFailureDto) {
    return this.chaosService.toggleOutboxFailure(dto.enabled);
  }

  @Post('toggle-ai-circuit')
  @ApiOperation({ summary: 'Forzar apertura/cierre del Circuit Breaker de AI Proxy' })
  toggleAiCircuit(@Body() dto: ToggleAiCircuitDto) {
    return this.chaosService.toggleAiCircuit(dto.state);
  }

  @Post('reset-demo')
  @ApiOperation({ summary: 'Restablecer lote demo, bóveda, OC/aprobación y Circuit Breaker en 1 clic' })
  async resetDemo(@Body() _body?: unknown) {
    return this.chaosService.resetDemo();
  }
}
