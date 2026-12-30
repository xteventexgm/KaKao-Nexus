import crypto from 'node:crypto';
import {
  DeviceCommandPayloadSchema,
  SITE_TO_TOPIC_SLUG,
  buildMqttTopic,
  type BiometricEventPayload,
  type ClimateTelemetryPayload,
  type DoorStockEventPayload,
} from '@kakao-nexus/contracts';
import type { ICoreBridgeClient } from '../bridge/core-bridge-client.js';
import type { DynamicRuleRow } from '../db/iot-repository.js';
import { emitIotLog, iotMetrics } from '../instrumentation.js';

export interface RuleState {
  code: string;
  isActive: boolean;
  params: Record<string, unknown>;
}

export type CommandPublisher = (topic: string, payloadJson: string) => Promise<void>;

const DEFAULT_RULES: Record<string, RuleState> = {
  'R-CLIM-01': {
    code: 'R-CLIM-01',
    isActive: true,
    params: { tempMaxC: 22.0, humidityMaxPct: 65.0, consecutiveCount: 2, peakTempC: 25.0 },
  },
  'R-BIO-02': {
    code: 'R-BIO-02',
    isActive: true,
    params: { maxDenied: 3, windowSeconds: 120, blockDispatch: true },
  },
  'R-BIO-03': {
    code: 'R-BIO-03',
    isActive: true,
    params: { mode: 'APPROVAL_SIGN', requireSoD: true },
  },
  'R-OPS-04': {
    code: 'R-OPS-04',
    isActive: true,
    params: { doorOpenMaxSeconds: 120, hopperMinPct: 20.0 },
  },
};

function numParam(params: Record<string, unknown>, key: string, fallback: number): number {
  const val = params[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export class DynamicRuleEngine {
  private readonly rules = new Map<string, RuleState>();
  private readonly climateStreaks = new Map<string, number>();
  private readonly bioFailureWindows = new Map<string, number[]>();

  constructor(
    private readonly coreBridge: ICoreBridgeClient,
    private readonly publishCommand?: CommandPublisher,
  ) {
    for (const [code, rule] of Object.entries(DEFAULT_RULES)) {
      this.rules.set(code, { ...rule, params: { ...rule.params } });
    }
  }

  hydrateFromDb(rows: DynamicRuleRow[]): void {
    for (const row of rows) {
      this.rules.set(row.code, {
        code: row.code,
        isActive: row.is_active,
        params: { ...(row.params_json ?? {}) },
      });
    }
  }

  /**
   * Recarga en caliente (< 1 s) invocada al recibir `rules.updated` por RabbitMQ.
   */
  applyHotUpdate(update: {
    code: string;
    isActive?: boolean;
    paramsJson?: Record<string, unknown>;
  }): void {
    const prev = this.rules.get(update.code) ?? {
      code: update.code,
      isActive: true,
      params: {},
    };
    const next: RuleState = {
      code: update.code,
      isActive: update.isActive ?? prev.isActive,
      params: update.paramsJson ? { ...update.paramsJson } : prev.params,
    };
    this.rules.set(update.code, next);
    // Resetear rachas al cambiar umbral para evaluar limpiamente con el nuevo criterio
    if (update.code === 'R-CLIM-01') {
      this.climateStreaks.clear();
    }
    emitIotLog('INFO', `Regla IoT recargada en caliente: ${update.code}`, {
      rule_code: update.code,
      is_active: next.isActive,
    });
  }

  getRulesSnapshot(): RuleState[] {
    return Array.from(this.rules.values());
  }

  async evaluateClimate(
    payload: ClimateTelemetryPayload,
    isLate: boolean,
    traceId: string,
  ): Promise<{ triggered: boolean; ruleCode?: string }> {
    const rule = this.rules.get('R-CLIM-01');
    if (!rule || !rule.isActive || isLate) {
      return { triggered: false };
    }

    const tempMaxC = numParam(rule.params, 'tempMaxC', 22.0);
    const humidityMaxPct = numParam(rule.params, 'humidityMaxPct', 65.0);
    const consecutiveCount = Math.max(1, Math.floor(numParam(rule.params, 'consecutiveCount', 2)));
    const peakTempC = numParam(rule.params, 'peakTempC', 25.0);

    const streakKey = `${payload.device_id}:${payload.warehouse_id}`;
    const isPeak = payload.temperature_c > peakTempC;
    const isOutOfRange = payload.temperature_c > tempMaxC || payload.humidity_pct > humidityMaxPct;

    if (!isOutOfRange && !isPeak) {
      this.climateStreaks.set(streakKey, 0);
      return { triggered: false };
    }

    const streak = (this.climateStreaks.get(streakKey) ?? 0) + 1;
    this.climateStreaks.set(streakKey, streak);

    if (isPeak || streak >= consecutiveCount) {
      const reason = isPeak
        ? `Pico termico critico ${payload.temperature_c} C > ${peakTempC} C (HR ${payload.humidity_pct}%)`
        : `Excursion climatica sostenida (${streak} lecturas): T=${payload.temperature_c} C (max ${tempMaxC}), HR=${payload.humidity_pct}% (max ${humidityMaxPct}%)`;

      await this.coreBridge.triggerQuarantine(
        {
          message_id: payload.message_id,
          rule_code: 'R-CLIM-01',
          device_id: payload.device_id,
          site_id: payload.site_id,
          warehouse_id: payload.warehouse_id,
          temperature_c: payload.temperature_c,
          humidity_pct: payload.humidity_pct,
          reason,
          timestamp: payload.timestamp,
        },
        traceId,
      );

      iotMetrics.rulesTriggered.add(1, { rule_code: 'R-CLIM-01', site_id: payload.site_id });
      emitIotLog('WARN', 'Regla R-CLIM-01 disparada -> cuarentena solicitada en Core', {
        rule_code: 'R-CLIM-01',
        device_id: payload.device_id,
        warehouse_id: payload.warehouse_id,
        trace_id: traceId,
      });

      this.climateStreaks.set(streakKey, 0);
      return { triggered: true, ruleCode: 'R-CLIM-01' };
    }

    return { triggered: false };
  }

  async evaluateBiometric(
    payload: BiometricEventPayload,
    isLate: boolean,
    traceId: string,
  ): Promise<{ triggered: boolean; ruleCode?: string }> {
    const rBio02 = this.rules.get('R-BIO-02');
    const rBio03 = this.rules.get('R-BIO-03');

    // R-BIO-03: Firma biometrica fisica de aprobacion critica (OC / cuarentena)
    if (
      payload.mode === 'APPROVAL_SIGN' &&
      payload.event_type === 'FINGERPRINT_MATCH' &&
      payload.approval_id &&
      payload.template_hash &&
      payload.employee_code
    ) {
      if (!rBio03 || !rBio03.isActive) {
        return { triggered: false };
      }

      await this.coreBridge.submitBiometricSign(
        {
          message_id: payload.message_id,
          device_id: payload.device_id,
          site_id: payload.site_id,
          warehouse_id: payload.warehouse_id,
          approval_id: payload.approval_id,
          employee_code: payload.employee_code,
          template_hash: payload.template_hash,
          confidence: payload.confidence,
          timestamp: payload.timestamp,
        },
        traceId,
      );

      // Reset ventana de fallos en acceso exitoso
      this.bioFailureWindows.set(payload.device_id, []);
      iotMetrics.rulesTriggered.add(1, { rule_code: 'R-BIO-03', site_id: payload.site_id });
      emitIotLog('INFO', `Regla R-BIO-03: firma biometrica enviada a Core (${payload.approval_id})`, {
        rule_code: 'R-BIO-03',
        device_id: payload.device_id,
        approval_id: payload.approval_id,
        trace_id: traceId,
      });
      return { triggered: true, ruleCode: 'R-BIO-03' };
    }

    // R-BIO-02: Accesos, intentos denegados y tamper (registra siempre en biometric_access_logs)
    const maxDenied = rBio02 ? Math.floor(numParam(rBio02.params, 'maxDenied', 3)) : 3;
    const windowSeconds = rBio02 ? numParam(rBio02.params, 'windowSeconds', 120) : 120;

    const nowMs = Date.parse(payload.timestamp) || Date.now();
    let effectiveFailures = payload.consecutive_failures;

    if (payload.event_type === 'FINGERPRINT_MATCH') {
      this.bioFailureWindows.set(payload.device_id, []);
      effectiveFailures = 0;
    } else if (payload.event_type === 'FINGERPRINT_DENIED' && !isLate) {
      const cutoff = nowMs - windowSeconds * 1000;
      const list = (this.bioFailureWindows.get(payload.device_id) ?? []).filter((t) => t >= cutoff);
      list.push(nowMs);
      this.bioFailureWindows.set(payload.device_id, list);
      effectiveFailures = Math.max(payload.consecutive_failures, list.length);
    }

    await this.coreBridge.reportBiometricAccess(
      {
        message_id: payload.message_id,
        device_id: payload.device_id,
        site_id: payload.site_id,
        warehouse_id: payload.warehouse_id,
        event_type: payload.event_type,
        employee_code: payload.employee_code,
        ...(payload.template_hash ? { template_hash: payload.template_hash } : {}),
        confidence: payload.confidence,
        consecutive_failures: effectiveFailures,
        replayed: payload.replayed,
        timestamp: payload.timestamp,
      },
      traceId,
    );

    const breachDetected =
      Boolean(rBio02?.isActive) &&
      !isLate &&
      (payload.event_type === 'TAMPER' ||
        (payload.event_type === 'FINGERPRINT_DENIED' && effectiveFailures >= maxDenied));

    if (breachDetected) {
      iotMetrics.rulesTriggered.add(1, { rule_code: 'R-BIO-02', site_id: payload.site_id });
      emitIotLog('WARN', 'Regla R-BIO-02 disparada -> bloqueo preventivo + comando ALARM_ON a bio-01', {
        rule_code: 'R-BIO-02',
        device_id: payload.device_id,
        failures: effectiveFailures,
        trace_id: traceId,
      });

      if (this.publishCommand) {
        const slug = SITE_TO_TOPIC_SLUG[payload.site_id];
        const cmdTopic = buildMqttTopic(slug, 'biometric', payload.device_id, 'cmd');
        const cmd = DeviceCommandPayloadSchema.parse({
          command_id: crypto.randomUUID(),
          target_device_id: payload.device_id,
          action: 'ALARM_ON',
          payload: { reason: 'R-BIO-02', failures: effectiveFailures },
          timestamp: new Date().toISOString(),
        });
        await this.publishCommand(cmdTopic, JSON.stringify(cmd)).catch(() => undefined);
      }

      return { triggered: true, ruleCode: 'R-BIO-02' };
    }

    return { triggered: false };
  }

  async evaluateDoorStock(
    payload: DoorStockEventPayload,
    isLate: boolean,
    traceId: string,
  ): Promise<{ triggered: boolean; ruleCode?: string }> {
    const rule = this.rules.get('R-OPS-04');
    if (!rule || !rule.isActive || isLate) {
      return { triggered: false };
    }

    const doorOpenMaxSeconds = numParam(rule.params, 'doorOpenMaxSeconds', 120);
    const hopperMinPct = numParam(rule.params, 'hopperMinPct', 20.0);

    if (
      payload.event_type === 'DOOR_OPEN' &&
      payload.door_open_seconds !== undefined &&
      payload.door_open_seconds > doorOpenMaxSeconds
    ) {
      await this.coreBridge.reportOperationalAlert(
        {
          message_id: payload.message_id,
          rule_code: 'R-OPS-04',
          device_id: payload.device_id,
          site_id: payload.site_id,
          warehouse_id: payload.warehouse_id,
          alert_kind: 'DOOR_OPEN_EXCEEDED',
          door_open_seconds: payload.door_open_seconds,
          reason: `Puerta abierta ${payload.door_open_seconds} s (umbral maximo ${doorOpenMaxSeconds} s)`,
          timestamp: payload.timestamp,
        },
        traceId,
      );
      iotMetrics.rulesTriggered.add(1, { rule_code: 'R-OPS-04', site_id: payload.site_id });
      return { triggered: true, ruleCode: 'R-OPS-04' };
    }

    if (
      payload.event_type === 'HOPPER_LEVEL' &&
      payload.hopper_level_pct !== undefined &&
      payload.hopper_level_pct < hopperMinPct
    ) {
      await this.coreBridge.reportOperationalAlert(
        {
          message_id: payload.message_id,
          rule_code: 'R-OPS-04',
          device_id: payload.device_id,
          site_id: payload.site_id,
          warehouse_id: payload.warehouse_id,
          alert_kind: 'HOPPER_LOW',
          hopper_level_pct: payload.hopper_level_pct,
          reason: `Nivel de tolva en ${payload.hopper_level_pct}% por debajo del minimo ${hopperMinPct}%`,
          timestamp: payload.timestamp,
        },
        traceId,
      );
      iotMetrics.rulesTriggered.add(1, { rule_code: 'R-OPS-04', site_id: payload.site_id });
      return { triggered: true, ruleCode: 'R-OPS-04' };
    }

    return { triggered: false };
  }
}
