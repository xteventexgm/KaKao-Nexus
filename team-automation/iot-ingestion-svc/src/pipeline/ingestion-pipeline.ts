import crypto from 'node:crypto';
import {
  BiometricEventPayloadSchema,
  ClimateTelemetryPayloadSchema,
  DeviceStatusPayloadSchema,
  DoorStockEventPayloadSchema,
  MQTT_TOPIC_PATTERNS,
  WS_EVENT_NAMES,
} from '@kakao-nexus/contracts';
import type { ICoreBridgeClient } from '../bridge/core-bridge-client.js';
import type { IIotRepository } from '../db/iot-repository.js';
import type { IDeduplicator } from '../dedup/redis-dedup.js';
import { emitIotLog, iotMetrics } from '../instrumentation.js';
import type { DynamicRuleEngine } from '../rules/rule-engine.js';

export type PipelineOutcome =
  | { status: 'ingested'; channel: string; isLate: boolean; ruleTriggered?: string }
  | { status: 'duplicate'; messageId: string }
  | { status: 'dead_letter'; reason: string }
  | { status: 'status_pushed'; deviceId: string };

const SENSITIVE_KEY_REGEX = /(image|img|template|raw|finger|password|secret|token|key)/i;

/**
 * Sanitiza payloads rechazados antes de guardarlos en iot.iot_dead_letter:
 * garantiza cero fugas de imagenes crudas, plantillas biometricas o credenciales.
 */
export function sanitizeForDeadLetter(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    return value.length > 256 ? `${value.slice(0, 64)}...[TRUNCATED]` : value;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeForDeadLetter(item));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_REGEX.test(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = sanitizeForDeadLetter(v);
    }
  }
  return out;
}

/**
 * Pipeline estricto de 6 pasos (DOC-03 §4):
 * 1. Validacion estricta Zod (.strict()) -> iot.iot_dead_letter si falla
 * 2. Validacion de identidad de dispositivo (registro activo + coincidencia topico) y rango fisico
 * 3. Validacion de timestamp y deteccion de telemetria tardia (is_late)
 * 4. Deduplicacion idempotente por message_id en Redis (iot_duplicate_total)
 * 5. Persistencia historica en TimescaleDB (esquema iot.*)
 * 6. Evaluacion del motor de 4 reglas dinamicas + broadcast tiempo real al Digital Twin
 */
export class IngestionPipeline {
  private activeDevices: Set<string>;

  constructor(
    private readonly repo: IIotRepository,
    private readonly dedup: IDeduplicator,
    private readonly rules: DynamicRuleEngine,
    private readonly coreBridge: ICoreBridgeClient,
    private readonly lateThresholdSeconds = 300,
    initialDevices: Iterable<string> = ['bio-01', 'env-01', 'env-02', 'env-03', 'door-01', 'door-02', 'stock-01'],
  ) {
    this.activeDevices = new Set(initialDevices);
  }

  setActiveDevices(devices: Set<string>): void {
    this.activeDevices = devices;
  }

  private computeIsLate(timestampIso: string, replayed: boolean, nowMs = Date.now()): boolean {
    if (replayed) return true;
    const eventMs = Date.parse(timestampIso);
    if (!Number.isFinite(eventMs)) return false;
    return nowMs - eventMs > this.lateThresholdSeconds * 1000;
  }

  private async deadLetter(
    topic: string,
    rawObj: unknown,
    reason: string,
    traceId: string,
    deviceId?: string,
  ): Promise<PipelineOutcome> {
    iotMetrics.deadLettered.add(1, { reason: reason.slice(0, 48) });
    emitIotLog('WARN', `Payload enviado a iot.iot_dead_letter: ${reason}`, {
      topic,
      device_id: deviceId,
      trace_id: traceId,
    });
    await this.repo.insertDeadLetter({
      topic,
      deviceId,
      reason,
      sanitizedPayload: sanitizeForDeadLetter(rawObj),
      traceId,
    });
    return { status: 'dead_letter', reason };
  }

  async processMessage(topic: string, rawPayloadText: string, nowMs = Date.now()): Promise<PipelineOutcome> {
    const traceId = crypto.randomUUID();

    // Paso 1a: JSON valido
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawPayloadText);
    } catch {
      return this.deadLetter(topic, { raw_preview: rawPayloadText.slice(0, 80) }, 'INVALID_JSON', traceId);
    }

    // Canal STATUS / LWT (QoS 0 retain)
    const statusMatch = topic.match(MQTT_TOPIC_PATTERNS.STATUS_REGEX);
    if (statusMatch) {
      const topicDeviceId = statusMatch[3];
      const parsed = DeviceStatusPayloadSchema.safeParse(parsedJson);
      if (!parsed.success) {
        return this.deadLetter(topic, parsedJson, 'SCHEMA_VALIDATION_STATUS_FAILED', traceId, topicDeviceId);
      }
      if (parsed.data.device_id !== topicDeviceId || !this.activeDevices.has(parsed.data.device_id)) {
        return this.deadLetter(topic, parsedJson, 'DEVICE_IDENTITY_MISMATCH', traceId, parsed.data.device_id);
      }

      await this.coreBridge.pushRealtimeTelemetry(
        {
          event: WS_EVENT_NAMES.DEVICE_STATUS,
          device_id: parsed.data.device_id,
          site_id: parsed.data.site_id,
          status: parsed.data.status,
          timestamp: parsed.data.timestamp,
        },
        traceId,
      );
      return { status: 'status_pushed', deviceId: parsed.data.device_id };
    }

    // Canal CLIMATE TELEMETRY (QoS 1)
    const climateMatch = topic.match(MQTT_TOPIC_PATTERNS.CLIMATE_TELEMETRY_REGEX);
    if (climateMatch) {
      const topicDeviceId = climateMatch[2];
      const parsed = ClimateTelemetryPayloadSchema.safeParse(parsedJson);
      if (!parsed.success) {
        return this.deadLetter(topic, parsedJson, 'SCHEMA_OR_RANGE_VALIDATION_CLIMATE_FAILED', traceId, topicDeviceId);
      }
      const data = parsed.data;
      if (data.device_id !== topicDeviceId || !this.activeDevices.has(data.device_id)) {
        return this.deadLetter(topic, parsedJson, 'DEVICE_IDENTITY_MISMATCH', traceId, data.device_id);
      }

      // Paso 4: Deduplicacion Redis por message_id
      const isNew = await this.dedup.acquire(data.message_id);
      if (!isNew) {
        iotMetrics.duplicatesSkipped.add(1, { channel: 'climate', device_id: data.device_id });
        return { status: 'duplicate', messageId: data.message_id };
      }

      // Paso 3: Telemetria tardia
      const isLate = this.computeIsLate(data.timestamp, data.replayed, nowMs);
      if (isLate) iotMetrics.lateMessages.add(1, { channel: 'climate', device_id: data.device_id });

      // Paso 5: Persistencia TimescaleDB iot.telemetry_climate
      await this.repo.insertClimate(data, isLate);
      iotMetrics.messagesIngested.add(1, { channel: 'climate', site_id: data.site_id });

      // Paso 6: Motor de reglas + push Digital Twin
      const ruleRes = await this.rules.evaluateClimate(data, isLate, traceId);
      await this.coreBridge.pushRealtimeTelemetry(
        {
          event: WS_EVENT_NAMES.TELEMETRY_UPDATED,
          site_id: data.site_id,
          warehouse_id: data.warehouse_id,
          device_id: data.device_id,
          temperature_c: data.temperature_c,
          humidity_pct: data.humidity_pct,
          is_late: isLate,
          timestamp: data.timestamp,
        },
        traceId,
      );

      return { status: 'ingested', channel: 'climate', isLate, ruleTriggered: ruleRes.ruleCode };
    }

    // Canal DOOR / STOCK EVENT (QoS 1)
    const doorStockMatch = topic.match(MQTT_TOPIC_PATTERNS.DOOR_STOCK_EVENT_REGEX);
    if (doorStockMatch) {
      const topicDeviceId = doorStockMatch[3];
      const parsed = DoorStockEventPayloadSchema.safeParse(parsedJson);
      if (!parsed.success) {
        return this.deadLetter(topic, parsedJson, 'SCHEMA_VALIDATION_DOOR_STOCK_FAILED', traceId, topicDeviceId);
      }
      const data = parsed.data;
      if (data.device_id !== topicDeviceId || !this.activeDevices.has(data.device_id)) {
        return this.deadLetter(topic, parsedJson, 'DEVICE_IDENTITY_MISMATCH', traceId, data.device_id);
      }

      const isNew = await this.dedup.acquire(data.message_id);
      if (!isNew) {
        iotMetrics.duplicatesSkipped.add(1, { channel: 'door_stock', device_id: data.device_id });
        return { status: 'duplicate', messageId: data.message_id };
      }

      const isLate = this.computeIsLate(data.timestamp, data.replayed, nowMs);
      if (isLate) iotMetrics.lateMessages.add(1, { channel: 'door_stock', device_id: data.device_id });

      await this.repo.insertDoorStock(data, isLate);
      iotMetrics.messagesIngested.add(1, { channel: 'door_stock', site_id: data.site_id });

      const ruleRes = await this.rules.evaluateDoorStock(data, isLate, traceId);
      await this.coreBridge.pushRealtimeTelemetry(
        {
          event: WS_EVENT_NAMES.TELEMETRY_UPDATED,
          site_id: data.site_id,
          warehouse_id: data.warehouse_id,
          device_id: data.device_id,
          ...(data.door_open_seconds !== undefined ? { door_open_seconds: data.door_open_seconds } : {}),
          ...(data.hopper_level_pct !== undefined ? { hopper_level_pct: data.hopper_level_pct } : {}),
          is_late: isLate,
          timestamp: data.timestamp,
        },
        traceId,
      );

      return { status: 'ingested', channel: 'door_stock', isLate, ruleTriggered: ruleRes.ruleCode };
    }

    // Canal BIOMETRIC EVENT (QoS 2)
    const bioMatch = topic.match(MQTT_TOPIC_PATTERNS.BIOMETRIC_EVENT_REGEX);
    if (bioMatch) {
      const topicDeviceId = bioMatch[2];
      const parsed = BiometricEventPayloadSchema.safeParse(parsedJson);
      if (!parsed.success) {
        return this.deadLetter(topic, parsedJson, 'SCHEMA_VALIDATION_BIOMETRIC_FAILED', traceId, topicDeviceId);
      }
      const data = parsed.data;
      if (data.device_id !== topicDeviceId || !this.activeDevices.has(data.device_id)) {
        return this.deadLetter(topic, parsedJson, 'DEVICE_IDENTITY_MISMATCH', traceId, data.device_id);
      }

      const isNew = await this.dedup.acquire(data.message_id);
      if (!isNew) {
        iotMetrics.duplicatesSkipped.add(1, { channel: 'biometric', device_id: data.device_id });
        return { status: 'duplicate', messageId: data.message_id };
      }

      const isLate = this.computeIsLate(data.timestamp, data.replayed, nowMs);
      if (isLate) iotMetrics.lateMessages.add(1, { channel: 'biometric', device_id: data.device_id });

      await this.repo.insertBiometricEvent(data, isLate);
      iotMetrics.messagesIngested.add(1, { channel: 'biometric', site_id: data.site_id });

      const ruleRes = await this.rules.evaluateBiometric(data, isLate, traceId);
      return { status: 'ingested', channel: 'biometric', isLate, ruleTriggered: ruleRes.ruleCode };
    }

    return this.deadLetter(topic, parsedJson, 'UNRECOGNIZED_TOPIC', traceId);
  }
}
