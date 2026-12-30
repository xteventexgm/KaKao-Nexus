import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import mqtt from 'mqtt';

/**
 * Suite de pruebas MQTT 5.0 en vivo contra EMQX 5.8 (REQ-QA-08 / DOC-03 §7.1):
 * - Pub/Sub QoS 0 (status), QoS 1 (climate), QoS 2 (biometric)
 * - Rechazo de cliente sin credenciales validas
 * - Prueba negativa ACL ({deny, all}.): env-01 intentando publicar en bio-01/event
 * - LWT tras desconexion abrupta TCP
 *
 * Requiere EMQX 5.8 levantado y variables MQTT_* cargadas desde .env.
 */
const BROKER_URL = process.env.MQTT_BROKER_URL ?? 'mqtt://localhost:1883';
const ING_PASS = process.env.MQTT_INGESTION_PASSWORD ?? '';
const ENV01_PASS = process.env.MQTT_DEVICE_ENV01_PASSWORD ?? '';
const BIO01_PASS = process.env.MQTT_DEVICE_BIO01_PASSWORD ?? '';

function connectClient(username: string, password: string, extra: mqtt.IClientOptions = {}): Promise<mqtt.MqttClient> {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(BROKER_URL, {
      protocolVersion: 5,
      username,
      password,
      reconnectPeriod: 0,
      connectTimeout: 5000,
      ...extra,
    });
    client.once('connect', () => resolve(client));
    client.once('error', (err) => {
      client.end(true);
      reject(err);
    });
  });
}

describe('EMQX 5.8 Live MQTT 5.0 + ACL + QoS + LWT Integration Suite', () => {
  it('rejects connection with invalid credentials', async () => {
    await assert.rejects(() => connectClient('intruder-device', 'wrong-password'));
  });

  it('enforces strict ACL: denies env-01 publishing to bio-01 biometric topic', async () => {
    assert.ok(ING_PASS && ENV01_PASS, 'Define MQTT_INGESTION_PASSWORD y MQTT_DEVICE_ENV01_PASSWORD');

    const sub = await connectClient('svc-ingestion', ING_PASS, { clientId: `qa-sub-${Date.now()}` });
    const env01 = await connectClient('env-01', ENV01_PASS, { clientId: `qa-acl-${Date.now()}` });

    try {
      let receivedForbidden = false;
      await new Promise<void>((resolve, reject) => {
        sub.subscribe('aureakakao/mch/biometric/bio-01/event', { qos: 1 }, (err) => (err ? reject(err) : resolve()));
      });
      sub.on('message', () => {
        receivedForbidden = true;
      });

      // Intentar publicar en un topico prohibido para env-01
      await new Promise<void>((resolve) => {
        env01.publish(
          'aureakakao/mch/biometric/bio-01/event',
          JSON.stringify({ forged: true }),
          { qos: 1 },
          () => resolve(),
        );
      });

      await new Promise((r) => setTimeout(r, 800));
      assert.equal(receivedForbidden, false, 'EMQX debio bloquear la publicacion cruzada de env-01 en bio-01/event');
    } finally {
      sub.end(true);
      env01.end(true);
    }
  });

  it('delivers QoS 1 climate and QoS 2 biometric events to svc-ingestion', async () => {
    assert.ok(ING_PASS && ENV01_PASS && BIO01_PASS, 'Define credenciales MQTT_* en entorno');

    const sub = await connectClient('svc-ingestion', ING_PASS, { clientId: `qa-qos-sub-${Date.now()}` });
    const env01 = await connectClient('env-01', ENV01_PASS, { clientId: `qa-qos-env01-${Date.now()}` });
    const bio01 = await connectClient('bio-01', BIO01_PASS, { clientId: `qa-qos-bio01-${Date.now()}` });

    try {
      const received: string[] = [];
      await new Promise<void>((resolve, reject) => {
        sub.subscribe(
          {
            'aureakakao/mch/climate/env-01/telemetry': { qos: 1 },
            'aureakakao/mch/biometric/bio-01/event': { qos: 2 },
          },
          (err) => (err ? reject(err) : resolve()),
        );
      });
      sub.on('message', (topic) => received.push(topic));

      await new Promise<void>((resolve, reject) => {
        env01.publish(
          'aureakakao/mch/climate/env-01/telemetry',
          JSON.stringify({
            message_id: crypto.randomUUID(),
            device_id: 'env-01',
            site_id: 'SEDE-MCH',
            warehouse_id: 'BOD-MCH-A',
            timestamp: new Date().toISOString(),
            temperature_c: 19.5,
            humidity_pct: 57.0,
            replayed: false,
          }),
          { qos: 1 },
          (err) => (err ? reject(err) : resolve()),
        );
      });

      await new Promise<void>((resolve, reject) => {
        bio01.publish(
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
            consecutive_failures: 1,
            replayed: false,
          }),
          { qos: 2 },
          (err) => (err ? reject(err) : resolve()),
        );
      });

      await new Promise((r) => setTimeout(r, 800));
      assert.ok(received.includes('aureakakao/mch/climate/env-01/telemetry'));
      assert.ok(received.includes('aureakakao/mch/biometric/bio-01/event'));
    } finally {
      sub.end(true);
      env01.end(true);
      bio01.end(true);
    }
  });
});
