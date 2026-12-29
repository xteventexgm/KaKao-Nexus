import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { EnvService } from '../../config/env.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CircuitBreakerService } from './circuit-breaker.service';

@Injectable()
export class AiProxyService {
  constructor(
    private readonly env: EnvService,
    private readonly redis: RedisService,
    private readonly circuitBreaker: CircuitBreakerService,
    private readonly auditService: AuditService,
  ) {}

  async chat(
    question: string,
    actor: AuthUser,
    authHeader: string | undefined,
    traceId?: string,
  ) {
    if (!this.circuitBreaker.canExecute()) {
      throw await this.buildDegradedException('CIRCUIT_OPEN', actor, traceId);
    }

    try {
      const response = await fetch(`${this.env.aiAssistantUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authHeader ? { Authorization: authHeader } : {}),
          ...(traceId ? { 'X-Trace-Id': traceId } : {}),
        },
        body: JSON.stringify({
          question,
          site_id: actor.siteId,
          role: actor.role,
        }),
        signal: AbortSignal.timeout(this.env.aiTimeoutMs),
      });

      if (!response.ok) {
        this.circuitBreaker.recordFailure();
        throw await this.buildDegradedException(`AI_UPSTREAM_${response.status}`, actor, traceId);
      }

      const data = (await response.json()) as Record<string, unknown>;
      this.circuitBreaker.recordSuccess();

      await this.auditService
        .record({
          actorId: actor.sub,
          role: actor.role,
          siteId: actor.siteId,
          action: 'AI_CHAT_QUERY',
          entityType: 'ai_assistant',
          afterJson: { questionLength: question.length, status: 'ok' },
          traceId,
        })
        .catch(() => undefined);

      return data;
    } catch (err) {
      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      this.circuitBreaker.recordFailure();
      throw await this.buildDegradedException('AI_SERVICE_UNAVAILABLE', actor, traceId);
    }
  }

  private async buildDegradedException(reason: string, actor: AuthUser, traceId?: string) {
    let cachedKpis: unknown = null;
    try {
      if (this.redis.client.status === 'wait') {
        await this.redis.client.connect();
      }
      const key = `kpi:dashboard:${actor.siteId ?? 'GLOBAL'}`;
      const raw = await this.redis.client.get(key);
      if (raw) {
        cachedKpis = JSON.parse(raw);
      }
    } catch {
      cachedKpis = null;
    }

    return new ServiceUnavailableException({
      statusCode: 503,
      fallback: true,
      reason,
      circuitState: this.circuitBreaker.getState(),
      message:
        'Asistente IA temporalmente no disponible. El núcleo ERP, IoT, Digital Twin y App Móvil siguen 100% operativos.',
      cachedKpis,
      trace_id: traceId ?? 'unknown',
    });
  }
}
