import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Role } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { Observable, Subject, filter, map } from 'rxjs';
import { EnvService } from '../../config/env.service';
import { GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';

export interface RealtimeEventPayload {
  event: string;
  site_id?: string;
  [key: string]: unknown;
}

@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly stream$ = new Subject<RealtimeEventPayload>();

  @WebSocketServer()
  server?: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly env: EnvService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const authToken =
      (client.handshake.auth?.token as string | undefined) ??
      client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (!authToken) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        role: Role;
        siteId?: string | null;
      }>(authToken, { secret: this.env.jwtSecret });

      if (GLOBAL_SCOPE_ROLES.has(payload.role)) {
        await client.join('global');
      } else if (payload.siteId) {
        await client.join(`site:${payload.siteId}`);
      } else {
        client.disconnect(true);
        return;
      }
      this.logger.debug(`WS conectado: ${payload.sub} (${payload.role})`);
    } catch {
      client.disconnect(true);
    }
  }

  emitEvent(payload: RealtimeEventPayload): void {
    this.stream$.next(payload);
    if (!this.server) {
      return;
    }
    this.server.to('global').emit(payload.event, payload);
    if (payload.site_id) {
      this.server.to(`site:${payload.site_id}`).emit(payload.event, payload);
    }
  }

  asSseStream(role: Role, siteId: string | null): Observable<{ type: string; data: RealtimeEventPayload }> {
    const isGlobal = GLOBAL_SCOPE_ROLES.has(role);
    return this.stream$.pipe(
      filter((evt) => isGlobal || !evt.site_id || evt.site_id === siteId),
      map((evt) => ({ type: evt.event, data: evt })),
    );
  }
}
