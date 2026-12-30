import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import type {
  BiometricEventPayload,
  ClimateTelemetryPayload,
  DoorStockEventPayload,
} from '@kakao-nexus/contracts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface DynamicRuleRow {
  code: string;
  is_active: boolean;
  params_json: Record<string, unknown>;
}

export interface IIotRepository {
  insertClimate(payload: ClimateTelemetryPayload, isLate: boolean): Promise<void>;
  insertDoorStock(payload: DoorStockEventPayload, isLate: boolean): Promise<void>;
  insertBiometricEvent(payload: BiometricEventPayload, isLate: boolean): Promise<void>;
  insertDeadLetter(entry: {
    topic: string;
    deviceId?: string;
    reason: string;
    sanitizedPayload: unknown;
    traceId: string;
  }): Promise<void>;
  loadActiveDevices(): Promise<Set<string>>;
  loadDynamicRules(): Promise<DynamicRuleRow[]>;
  checkHealth(): Promise<boolean>;
}

export const DEFAULT_SEEDED_DEVICES = [
  'bio-01',
  'env-01',
  'env-02',
  'env-03',
  'door-01',
  'door-02',
  'stock-01',
] as const;

export class TimescaleIotRepository implements IIotRepository {
  readonly pool: Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  async runInitDdl(): Promise<void> {
    const ddlPath = path.resolve(__dirname, '../../sql/01_init_iot_hypertables.sql');
    const sql = fs.readFileSync(ddlPath, 'utf8');
    await this.pool.query(sql);
  }

  async insertClimate(payload: ClimateTelemetryPayload, isLate: boolean): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO iot.telemetry_climate (
        ts, device_id, site_id, warehouse_id, temperature_c, humidity_pct,
        message_id, battery_pct, replayed, is_late
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (message_id, ts) DO NOTHING
      `,
      [
        payload.timestamp,
        payload.device_id,
        payload.site_id,
        payload.warehouse_id,
        payload.temperature_c,
        payload.humidity_pct,
        payload.message_id,
        payload.battery_pct ?? null,
        payload.replayed,
        isLate,
      ],
    );
  }

  async insertDoorStock(payload: DoorStockEventPayload, isLate: boolean): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO iot.telemetry_door_stock (
        ts, message_id, device_id, site_id, warehouse_id, event_type,
        door_open_seconds, hopper_level_pct, replayed, is_late
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (message_id, ts) DO NOTHING
      `,
      [
        payload.timestamp,
        payload.message_id,
        payload.device_id,
        payload.site_id,
        payload.warehouse_id,
        payload.event_type,
        payload.door_open_seconds ?? null,
        payload.hopper_level_pct ?? null,
        payload.replayed,
        isLate,
      ],
    );
  }

  async insertBiometricEvent(payload: BiometricEventPayload, isLate: boolean): Promise<void> {
    // Privacidad: iot.biometric_events nunca guarda imagen ni template_hash completo
    await this.pool.query(
      `
      INSERT INTO iot.biometric_events (
        ts, message_id, device_id, site_id, warehouse_id, event_type, mode,
        employee_code, confidence, consecutive_failures, approval_id, replayed, is_late
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (message_id, ts) DO NOTHING
      `,
      [
        payload.timestamp,
        payload.message_id,
        payload.device_id,
        payload.site_id,
        payload.warehouse_id,
        payload.event_type,
        payload.mode,
        payload.employee_code || null,
        payload.confidence,
        payload.consecutive_failures,
        payload.approval_id ?? null,
        payload.replayed,
        isLate,
      ],
    );
  }

  async insertDeadLetter(entry: {
    topic: string;
    deviceId?: string;
    reason: string;
    sanitizedPayload: unknown;
    traceId: string;
  }): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO iot.iot_dead_letter (topic, device_id, reason, sanitized_payload, trace_id)
      VALUES ($1, $2, $3, $4::jsonb, $5)
      `,
      [
        entry.topic,
        entry.deviceId ?? null,
        entry.reason.slice(0, 500),
        JSON.stringify(entry.sanitizedPayload ?? null),
        entry.traceId,
      ],
    );
  }

  async loadActiveDevices(): Promise<Set<string>> {
    try {
      const res = await this.pool.query<{ id: string }>(`SELECT id FROM public.iot_devices`);
      if (res.rows.length > 0) {
        return new Set(res.rows.map((r) => r.id));
      }
    } catch {
      // Fallback seguro si public.iot_devices aun no ha sido migrada por Core
    }
    return new Set(DEFAULT_SEEDED_DEVICES);
  }

  async loadDynamicRules(): Promise<DynamicRuleRow[]> {
    try {
      const res = await this.pool.query<DynamicRuleRow>(
        `SELECT code, is_active, params_json FROM public.iot_alert_rules ORDER BY code ASC`,
      );
      return res.rows;
    } catch {
      return [];
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
