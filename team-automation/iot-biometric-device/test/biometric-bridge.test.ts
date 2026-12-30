import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { BiometricEventPayloadSchema } from '@kakao-nexus/contracts';
import { BiometricDeviceBridge } from '../src/bridge/biometric-bridge.js';
import { loadConfig } from '../src/config.js';
import type { IBiometricScanner, VerifyCaptureResult } from '../src/hardware/secugen-driver.js';
import { BiometricSqliteStore } from '../src/store/sqlite-store.js';

const DEMO_HASH = `sha256:${crypto.createHash('sha256').update('DEMO-FINGER-TEMPLATE').digest('hex')}`;

class FakeScanner implements IBiometricScanner {
  ledState = false;
  nextResult: VerifyCaptureResult = {
    ok: true,
    matched: true,
    model: 'SecuGen Hamster Plus (FDU03)',
    employee_code: 'EMP-GER-001',
    template_hash: DEMO_HASH,
    confidence: 95,
    raw_score: 189,
    image_quality: 88,
  };

  async getInfo() {
    return {
      ok: true as const,
      model: 'SecuGen Hamster Plus (FDU03)',
      device_id_usb: 0,
      serial_number: 'TEST-SN',
      image_width: 260,
      image_height: 300,
      image_dpi: 500,
      fw_version: '0x106',
      brightness: 50,
      contrast: 10,
      gain: 16,
    };
  }

  async setLed(on: boolean) {
    this.ledState = on;
  }

  async captureEnroll() {
    return {
      ok: true as const,
      model: 'SecuGen Hamster Plus (FDU03)',
      serial_number: 'TEST-SN',
      template_hash: DEMO_HASH,
      template_b64: Buffer.from('fake-template').toString('base64'),
      quality_1: 85,
      quality_2: 88,
      self_match_score: 190,
      confidence: 95,
    };
  }

  async captureVerify(): Promise<VerifyCaptureResult> {
    return this.nextResult;
  }
}

describe('BiometricDeviceBridge (bio-01 SecuGen Camino B)', () => {
  it('enforces the Biometric Golden Rule: rejects raw image or extra fields', () => {
    const invalid = BiometricEventPayloadSchema.safeParse({
      message_id: crypto.randomUUID(),
      device_id: 'bio-01',
      site_id: 'SEDE-MCH',
      warehouse_id: 'BOD-MCH-A',
      timestamp: new Date().toISOString(),
      event_type: 'FINGERPRINT_MATCH',
      mode: 'ACCESS',
      employee_code: 'EMP-GER-001',
      template_hash: DEMO_HASH,
      confidence: 94,
      consecutive_failures: 0,
      replayed: false,
      raw_image_base64: 'SHOULD_NEVER_BE_ALLOWED',
    });

    assert.equal(invalid.success, false);
  });

  it('tracks 3 consecutive denied attempts and persists offline queue in SQLite', async () => {
    const config = loadConfig({ SQLITE_DB_PATH: ':memory:' });
    const store = new BiometricSqliteStore(':memory:');
    const scanner = new FakeScanner();
    const bridge = new BiometricDeviceBridge(config, store, scanner, () => undefined);

    try {
      scanner.nextResult = {
        ok: true,
        matched: false,
        model: 'SecuGen Hamster Plus (FDU03)',
        employee_code: '',
        confidence: 12,
        raw_score: 24,
        image_quality: 70,
      };

      const r1 = await bridge.scanAndPublish('ACCESS');
      const r2 = await bridge.scanAndPublish('ACCESS');
      const r3 = await bridge.scanAndPublish('ACCESS');

      assert.equal(r1.payload.consecutive_failures, 1);
      assert.equal(r2.payload.consecutive_failures, 2);
      assert.equal(r3.payload.consecutive_failures, 3);
      assert.equal(r3.delivered, 'queued_offline');
      assert.equal(store.countOfflineEvents(), 3);

      // Un match valido reinicia el contador de fallos
      scanner.nextResult = {
        ok: true,
        matched: true,
        model: 'SecuGen Hamster Plus (FDU03)',
        employee_code: 'EMP-GER-001',
        template_hash: DEMO_HASH,
        confidence: 96,
        raw_score: 191,
        image_quality: 90,
      };

      const r4 = await bridge.scanAndPublish('APPROVAL_SIGN', 'APR-2027-0042');
      assert.equal(r4.payload.event_type, 'FINGERPRINT_MATCH');
      assert.equal(r4.payload.mode, 'APPROVAL_SIGN');
      assert.equal(r4.payload.approval_id, 'APR-2027-0042');
      assert.equal(r4.payload.consecutive_failures, 0);
      assert.equal(store.countOfflineEvents(), 4);
    } finally {
      store.close();
    }
  });

  it('switches mode and toggles physical scanner LED via MQTT cmd contract', async () => {
    const config = loadConfig({ SQLITE_DB_PATH: ':memory:' });
    const store = new BiometricSqliteStore(':memory:');
    const scanner = new FakeScanner();
    const bridge = new BiometricDeviceBridge(config, store, scanner, () => undefined);

    try {
      await bridge.handleCommandMessage(
        JSON.stringify({
          command_id: crypto.randomUUID(),
          target_device_id: 'bio-01',
          action: 'SET_MODE',
          payload: { mode: 'APPROVAL_SIGN', approval_id: 'APR-2027-0099' },
          timestamp: new Date().toISOString(),
        }),
      );
      assert.equal(bridge.getState().mode, 'APPROVAL_SIGN');
      assert.equal(bridge.getState().activeApprovalId, 'APR-2027-0099');

      await bridge.handleCommandMessage(
        JSON.stringify({
          command_id: crypto.randomUUID(),
          target_device_id: 'bio-01',
          action: 'ALARM_ON',
          payload: {},
          timestamp: new Date().toISOString(),
        }),
      );
      assert.equal(scanner.ledState, true);
      assert.equal(bridge.getState().alarmActive, true);

      await bridge.handleCommandMessage(
        JSON.stringify({
          command_id: crypto.randomUUID(),
          target_device_id: 'bio-01',
          action: 'ALARM_OFF',
          payload: {},
          timestamp: new Date().toISOString(),
        }),
      );
      assert.equal(scanner.ledState, false);
    } finally {
      store.close();
    }
  });
});
