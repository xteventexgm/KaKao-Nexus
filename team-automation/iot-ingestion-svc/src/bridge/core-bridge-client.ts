import {
  InternalBiometricAccessRequestSchema,
  InternalBiometricSignRequestSchema,
  InternalOperationalAlertRequestSchema,
  InternalQuarantineRequestSchema,
  type InternalBiometricAccessRequest,
  type InternalBiometricSignRequest,
  type InternalOperationalAlertRequest,
  type InternalQuarantineRequest,
} from '@kakao-nexus/contracts';
import { emitIotLog } from '../instrumentation.js';

export interface ICoreBridgeClient {
  triggerQuarantine(payload: InternalQuarantineRequest, traceId: string): Promise<unknown>;
  reportBiometricAccess(payload: InternalBiometricAccessRequest, traceId: string): Promise<unknown>;
  submitBiometricSign(payload: InternalBiometricSignRequest, traceId: string): Promise<unknown>;
  reportOperationalAlert(payload: InternalOperationalAlertRequest, traceId: string): Promise<unknown>;
  pushRealtimeTelemetry(payload: Record<string, unknown>, traceId: string): Promise<void>;
}

export class HttpCoreBridgeClient implements ICoreBridgeClient {
  constructor(
    private readonly baseUrl: string,
    private readonly internalApiKey: string,
    private readonly timeoutMs: number,
  ) {}

  private async postJson(endpointPath: string, body: unknown, traceId: string): Promise<unknown> {
    const url = `${this.baseUrl.replace(/\/$/, '')}${endpointPath}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-api-key': this.internalApiKey,
        'X-Trace-Id': traceId,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      // keep raw text
    }

    if (!res.ok) {
      emitIotLog('WARN', `Core internal bridge returned HTTP ${res.status}`, {
        endpoint: endpointPath,
        http_status: res.status,
        trace_id: traceId,
      });
      throw new Error(`Core bridge ${endpointPath} fallo con HTTP ${res.status}: ${text.slice(0, 200)}`);
    }

    return parsed;
  }

  async triggerQuarantine(payload: InternalQuarantineRequest, traceId: string): Promise<unknown> {
    const validated = InternalQuarantineRequestSchema.parse(payload);
    return this.postJson('/internal/iot/quarantine', validated, traceId);
  }

  async reportBiometricAccess(payload: InternalBiometricAccessRequest, traceId: string): Promise<unknown> {
    const validated = InternalBiometricAccessRequestSchema.parse(payload);
    return this.postJson('/internal/biometric/access', validated, traceId);
  }

  async submitBiometricSign(payload: InternalBiometricSignRequest, traceId: string): Promise<unknown> {
    const validated = InternalBiometricSignRequestSchema.parse(payload);
    return this.postJson('/internal/approvals/biometric-sign', validated, traceId);
  }

  async reportOperationalAlert(payload: InternalOperationalAlertRequest, traceId: string): Promise<unknown> {
    const validated = InternalOperationalAlertRequestSchema.parse(payload);
    return this.postJson('/internal/iot/operational-alert', validated, traceId);
  }

  async pushRealtimeTelemetry(payload: Record<string, unknown>, traceId: string): Promise<void> {
    try {
      await this.postJson('/internal/iot/telemetry-push', payload, traceId);
    } catch (err) {
      emitIotLog('WARN', 'No se pudo emitir telemetry-push al Digital Twin (best-effort)', {
        error: (err as Error).message,
        trace_id: traceId,
      });
    }
  }
}
