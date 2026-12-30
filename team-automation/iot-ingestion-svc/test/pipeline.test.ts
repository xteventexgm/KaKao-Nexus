import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import type {
  BiometricEventPayload,
  ClimateTelemetryPayload,
  DoorStockEventPayload,
  InternalBiometricAccessRequest,
  InternalBiometricSignRequest,
  InternalOperationalAlertRequest,
  InternalQuarantineRequest,
} from '@kakao-nexus/contracts';
import type { ICoreBridgeClient } from '../src/bridge/core-bridge-client.js';
import type { DynamicRuleRow, IIotRepository } from '../src/db/iot-repository.js';
import type { IDeduplicator } from '../src/dedup/redis-dedup.js';
import { IngestionPipeline } from '../src/pipeline/ingestion-pipeline.js';
import { DynamicRuleEngine } from '../src/rules/rule-engine.js';

const DEMO_HASH = `sha256:${crypto.createHash('sha256').update('AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE').digest('hex')}`;

class InMemoryRepo implements IIotRepository {
  climateRows: Array<{ payload: ClimateTelemetryPayload; isLate: boolean }> = [];
  doorStockRows: Array<{ payload: DoorStockEventPayload; isLate: boolean }> = [];
  bioRows: Array<{ payload: BiometricEventPayload; isLate: boolean }> = [];
  deadLetters: Array<{ topic: string; deviceId?: string; reason: string; sanitizedPayload: unknown; traceId: string }> = [];

  async insertClimate(payload: ClimateTelemetryPayload, isLate: boolean) {
    this.climateRows.push({ payload, isLate });
  }
  async insertDoorStock(payload: DoorStockEventPayload, isLate: boolean) {
    this.doorStockRows.push({ payload, isLate });
  }
  async insertBiometricEvent(payload: BiometricEventPayload, isLate: boolean) {
    this.bioRows.push({ payload, isLate });
  }
  async insertDeadLetter(entry: { topic: string; deviceId?: string; reason: string; sanitizedPayload: unknown; traceId: string }) {
    this.deadLetters.push(entry);
  }
  async loadActiveDevices() {
    return new Set(['bio-01', 'env-01', 'env-02', 'env-03', 'door-01', 'door-02', 'stock-01']);
  }
  async loadDynamicRules(): Promise<DynamicRuleRow[]> {
    return [];
  }
  async checkHealth() {
    return true;
  }
}

class InMemoryDedup implements IDeduplicator {
  seen = new Set<string>();
  async acquire(messageId: string) {
    if (this.seen.has(messageId)) return false;
    this.seen.add(messageId);
    return true;
  }
  async checkHealth() {
    return true;
  }
  async close() {}
}

class FakeCoreBridge implements ICoreBridgeClient {
  quarantines: InternalQuarantineRequest[] = [];
  bioAccesses: InternalBiometricAccessRequest[] = [];
  bioSigns: InternalBiometricSignRequest[] = [];
  opAlerts: InternalOperationalAlertRequest[] = [];
  pushes: Record<string, unknown>[] = [];

  async triggerQuarantine(payload: InternalQuarantineRequest) {
    this.quarantines.push(payload);
    return { status: 'quarantined' };
  }
  async reportBiometricAccess(payload: InternalBiometricAccessRequest) {
    this.bioAccesses.push(payload);
    return { status: 'recorded' };
  }
  async submitBiometricSign(payload: InternalBiometricSignRequest) {
    this.bioSigns.push(payload);
    return { status: 'signed' };
  }
  async reportOperationalAlert(payload: InternalOperationalAlertRequest) {
    this.opAlerts.push(payload);
    return { status: 'alert_created' };
  }
  async pushRealtimeTelemetry(payload: Record<string, unknown>) {
    this.pushes.push(payload);
  }
}

function createHarness() {
  const repo = new InMemoryRepo();
  const dedup = new InMemoryDedup();
  const bridge = new FakeCoreBridge();
  const publishedCommands: Array<{ topic: string; payload: Record<string, unknown> }> = [];
  const rules = new DynamicRuleEngine(bridge, async (topic, payloadJson) => {
    publishedCommands.push({ topic, payload: JSON.parse(payloadJson) as Record<string, unknown> });
  });
  const pipeline = new IngestionPipeline(repo, dedup, rules, bridge, 300);
  return { repo, dedup, bridge, rules, pipeline, publishedCommands };
}

describe('iot-ingestion-svc 6-step pipeline & 4 dynamic rules', () => {
  it('Step 1: routes malformed or raw-biometric-image payloads to sanitized dead-letter', async () => {
    const { repo, pipeline } = createHarness();
    const res = await pipeline.processMessage(
      'aureakakao/mch/biometric/bio-01/event',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'bio-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: new Date().toISOString(),
        event_type: 'FINGERPRINT_MATCH',
        mode: 'ACCESS',
        employee_code: 'EMP-GER-001',
        template_hash: DEMO_HASH,
        confidence: 95,
        consecutive_failures: 0,
        raw_fingerprint_image: 'SUPER_SECRET_RAW_IMAGE_DATA',
      }),
    );

    assert.equal(res.status, 'dead_letter');
    assert.equal(repo.deadLetters.length, 1);
    const saved = repo.deadLetters[0].sanitizedPayload as Record<string, unknown>;
    assert.equal(saved.raw_fingerprint_image, '[REDACTED]');
    assert.equal(saved.template_hash, '[REDACTED]');
  });

  it('Step 2: rejects out-of-range physical values and topic/device spoofing', async () => {
    const { repo, pipeline } = createHarness();

    const oor = await pipeline.processMessage(
      'aureakakao/mch/climate/env-01/telemetry',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: new Date().toISOString(),
        temperature_c: 145.0,
        humidity_pct: 55.0,
        replayed: false,
      }),
    );
    assert.equal(oor.status, 'dead_letter');

    const spoof = await pipeline.processMessage(
      'aureakakao/mch/climate/env-01/telemetry',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'env-02',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: new Date().toISOString(),
        temperature_c: 20.0,
        humidity_pct: 55.0,
        replayed: false,
      }),
    );
    assert.equal(spoof.status, 'dead_letter');
    assert.equal(repo.deadLetters.length, 2);
  });

  it('Step 3: flags late/replayed telemetry as is_late=true without firing live quarantine', async () => {
    const { repo, bridge, pipeline } = createHarness();
    const oldTs = new Date(Date.now() - 15 * 60_000).toISOString();

    const res = await pipeline.processMessage(
      'aureakakao/mch/climate/env-01/telemetry',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: oldTs,
        temperature_c: 29.0,
        humidity_pct: 75.0,
        replayed: true,
      }),
    );

    assert.equal(res.status, 'ingested');
    assert.equal(res.isLate, true);
    assert.equal(repo.climateRows.length, 1);
    assert.equal(repo.climateRows[0].isLate, true);
    assert.equal(bridge.quarantines.length, 0);
  });

  it('Step 4: deduplicates duplicate message_id via Redis deduplicator', async () => {
    const { repo, pipeline } = createHarness();
    const msgId = crypto.randomUUID();
    const body = JSON.stringify({
      message_id: msgId,
      device_id: 'env-01',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      timestamp: new Date().toISOString(),
      temperature_c: 19.5,
      humidity_pct: 57.0,
      replayed: false,
    });

    const first = await pipeline.processMessage('aureakakao/mch/climate/env-01/telemetry', body);
    const second = await pipeline.processMessage('aureakakao/mch/climate/env-01/telemetry', body);

    assert.equal(first.status, 'ingested');
    assert.equal(second.status, 'duplicate');
    assert.equal(repo.climateRows.length, 1);
  });

  it('Rule R-CLIM-01: triggers quarantine on 2 consecutive readings > 22 C and hot-reloads threshold', async () => {
    const { bridge, rules, pipeline } = createHarness();
    const mk = (t: number) =>
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: new Date().toISOString(),
        temperature_c: t,
        humidity_pct: 58.0,
        replayed: false,
      });

    // 1ra lectura > 22 C (no pico): aun no dispara cuarentena
    await pipeline.processMessage('aureakakao/mch/climate/env-01/telemetry', mk(23.1));
    assert.equal(bridge.quarantines.length, 0);

    // 2da lectura consecutiva > 22 C: dispara R-CLIM-01
    await pipeline.processMessage('aureakakao/mch/climate/env-01/telemetry', mk(23.4));
    assert.equal(bridge.quarantines.length, 1);

    // Cambio inesperado en vivo (< 60 s): bajar umbral tempMaxC a 19.0 y consecutiveCount a 1
    rules.applyHotUpdate({
      code: 'R-CLIM-01',
      isActive: true,
      paramsJson: { tempMaxC: 19.0, humidityMaxPct: 65.0, consecutiveCount: 1, peakTempC: 25.0 },
    });

    await pipeline.processMessage('aureakakao/mch/climate/env-01/telemetry', mk(20.2));
    assert.equal(bridge.quarantines.length, 2);
  });

  it('Rule R-BIO-02 & R-BIO-03: blocks dispatch + emits ALARM_ON after 3 denials, and submits APPROVAL_SIGN', async () => {
    const { bridge, pipeline, publishedCommands } = createHarness();

    for (let i = 1; i <= 3; i++) {
      await pipeline.processMessage(
        'aureakakao/mch/biometric/bio-01/event',
        JSON.stringify({
          message_id: crypto.randomUUID(),
          device_id: 'bio-01',
          site_id: 'SEDE-MCH',
          warehouse_id: 'BOD-MCH-A',
          timestamp: new Date().toISOString(),
          event_type: 'FINGERPRINT_DENIED',
          mode: 'ACCESS',
          employee_code: '',
          confidence: 10,
          consecutive_failures: i,
          replayed: false,
        }),
      );
    }

    assert.equal(bridge.bioAccesses.length, 3);
    assert.equal(bridge.bioAccesses[2].consecutive_failures, 3);
    assert.equal(publishedCommands.length, 1);
    assert.equal(publishedCommands[0].topic, 'aureakakao/mch/biometric/bio-01/cmd');
    assert.equal(publishedCommands[0].payload.action, 'ALARM_ON');

    // Firma fisica de aprobacion critica (R-BIO-03)
    const signRes = await pipeline.processMessage(
      'aureakakao/mch/biometric/bio-01/event',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'bio-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: new Date().toISOString(),
        event_type: 'FINGERPRINT_MATCH',
        mode: 'APPROVAL_SIGN',
        employee_code: 'EMP-GER-001',
        template_hash: DEMO_HASH,
        confidence: 96,
        consecutive_failures: 0,
        approval_id: 'APR-2027-0042',
        replayed: false,
      }),
    );

    assert.equal(signRes.status, 'ingested');
    assert.equal(signRes.ruleTriggered, 'R-BIO-03');
    assert.equal(bridge.bioSigns.length, 1);
    assert.equal(bridge.bioSigns[0].approval_id, 'APR-2027-0042');
  });

  it('Rule R-OPS-04 & LWT status: triggers alerts on door > 120s and hopper < 20%, and forwards LWT status', async () => {
    const { bridge, pipeline } = createHarness();

    await pipeline.processMessage(
      'aureakakao/mch/door/door-01/event',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'door-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        timestamp: new Date().toISOString(),
        event_type: 'DOOR_OPEN',
        door_open_seconds: 150,
        replayed: false,
      }),
    );

    await pipeline.processMessage(
      'aureakakao/gye/stock/stock-01/event',
      JSON.stringify({
        message_id: crypto.randomUUID(),
        device_id: 'stock-01',
        site_id: 'SEDE-GYE',
        warehouse_id: 'BOD-GYE-TL',
        timestamp: new Date().toISOString(),
        event_type: 'HOPPER_LEVEL',
        hopper_level_pct: 14.5,
        replayed: false,
      }),
    );

    const lwt = await pipeline.processMessage(
      'aureakakao/uio/climate/env-03/status',
      JSON.stringify({
        device_id: 'env-03',
        site_id: 'SEDE-UIO',
        status: 'offline',
        timestamp: new Date().toISOString(),
      }),
    );

    assert.equal(bridge.opAlerts.length, 2);
    assert.equal(bridge.opAlerts[0].alert_kind, 'DOOR_OPEN_EXCEEDED');
    assert.equal(bridge.opAlerts[1].alert_kind, 'HOPPER_LOW');
    assert.equal(lwt.status, 'status_pushed');
    assert.ok(bridge.pushes.some((p) => p.event === 'device.status' && p.status === 'offline'));
  });
});
