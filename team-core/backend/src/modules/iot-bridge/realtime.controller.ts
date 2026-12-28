import { Controller, Sse } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { RealtimeGateway } from './realtime.gateway';

@ApiTags('Realtime (WS / SSE)')
@ApiBearerAuth()
@Controller('realtime')
export class RealtimeController {
  constructor(private readonly realtimeGateway: RealtimeGateway) {}

  @Sse('stream')
  @ApiOperation({ summary: 'Stream SSE en tiempo real filtrado por sede del usuario autenticado' })
  stream(@CurrentUser() user: AuthUser): Observable<{ type: string; data: unknown }> {
    return this.realtimeGateway.asSseStream(user.role, user.siteId);
  }
}
