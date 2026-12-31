import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import mqtt from 'mqtt';

/**
 * Suite de pruebas MQTT 5.0 en vivo contra EMQX 5.8 (REQ-QA-08 / DOC-03 §7.1):
 * 1. Rechazo de cliente sin credenciales validas
 * 2. Prueba negativa ACL ({deny, all}.): env-01 intentando publicar en bio-01/event
 * 3. Pub/Sub QoS 0 (status retain), QoS 1 (climate), QoS 2 (biometric transporte aislado)
 * 4. LWT tras desconexion abrupta TCP (status offline retenido)
 * 5. Sesion persistente (clean_start=false) y entrega al reconectar
 *
 * Opcional: definir MQTT_EVIDENCE_OUT=<ruta.json> para exportar evidencia sanitizada (sin secretos).
 */
const BROKER_URL = process.env.MQTT_BROKER_URL ?? 'mqtt://localhost:1883';
const CA_CERT_PATH = process.env.MQTT_CA_CERT_PATH ?? '';
const REJECT_UNAUTH = (process.env.MQTT_REJECT_UNAUTHORIZED ?? 'true').toLowerCase() !== 'false';
const ING_PASS = process.env.MQTT_INGESTION_PASSWORD ?? '';
const ENV01_PASS = process.env.MQTT_DEVICE_ENV01_PASSWORD ?? '';
const ENV03_PASS = process.env.MQTT_DEVICE_ENV03_PASSWORD ?? '';
const BIO01_PASS = process.env.MQTT_DEVICE_BIO01_PASSWORD ?? '';
const EVIDENCE_OUT = process.env.MQTT_EVIDENCE_OUT ?? '';

const evidenceResults: Array<{ test: string; status: 'PASS' | 'FAIL'; details: Record<string, unknown> }> = [];

function connectClient(username: string, password: string, extra: mqtt.IClientOptions = {}): Promise<mqtt.MqttClient> {
  const opts: mqtt.IClientOptions = {
    protocolVersion: 5,
    username,
    password,
    reconnectPeriod: 0,
    connectTimeout: 5000,
    ...extra,
  };
  if (BROKER_URL.startsWith('mqtts://')) {
    opts.rejectUnauthorized = REJECT_UNAUTH;
    if (CA_CERT_PATH && fs.existsSync(CA_CERT_PATH)) {
      opts.ca = fs.readFileSync(CA_CERT_PATH);
    }
  }

  return new Promise((resolve, reject) => {
    const client = mqtt.connect(BROKER_URL, opts);
    client.once('connect', () => resolve(client));
    client.once('error', (err) => {
      client.end(true);
      reject(err);
    });
  });
}

describe('EMQX 5.8 Live MQTT 5.0 + ACL + QoS 0/1/2 + LWT + Persistent Session Suite', () => {
  after(() => {
    if (!EVIDENCE_OUT) return;
    fs.mkdirSync(path.dirname(path.resolve(EVIDENCE_OUT)), { recursive: true });
    fs.writeFileSync(
      EVIDENCE_OUT,
      JSON.stringify(
        {
          suite: 'QA-09-mqtt-live',
          executed_at_utc: new Date().toISOString(),
          broker_protocol: BROKER_URL.startsWith('mqtts://') ? 'mqtts' : 'mqtt',
          passed: evidenceResults.filter((r) => r.status === 'PASS').length,
          total: evidenceResults.length,
          cases: evidenceResults,
        },
        null,
        2,
      ),
      'utf8',
    );
  });

  it('1. rejects connection with invalid credentials', async () => {
    await assert.rejects(() => connectClient('intruder-device', 'wrong-password'));
    evidenceResults.push({
      test: 'invalid_credentials_rejected',
      status: 'PASS',
      details: { username: 'intruder-device' },
    });
  });

  it('2. enforces strict ACL ({deny, all}.): denies env-01 publishing to bio-01 biometric topic', async () => {
    assert.ok(ING_PASS && ENV01_PASS, 'Define MQTT_INGESTION_PASSWORD y MQTT_DEVICE_ENV01_PASSWORD');

    const sub = await connectClient('svc-ingestion', ING_PASS, { clientId: `qa-acl-sub-${Date.now()}` });
    const env01 = await connectClient('env-01', ENV01_PASS, { clientId: `qa-acl-pub-${Date.now()}` });

    try {
      let receivedForbidden = false;
      await new Promise<void>((resolve, reject) => {
        sub.subscribe('aureakakao/mch/biometric/bio-01/event', { qos: 1 }, (err) => (err ? reject(err) : resolve()));
      });
      sub.on('message', () => {
        receivedForbidden = true;
      });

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
      evidenceResults.push({
        test: 'acl_cross_topic_denied',
        status: 'PASS',
        details: { publisher: 'env-01', forbidden_topic: 'aureakakao/mch/biometric/bio-01/event', delivered: false },
      });
    } finally {
      sub.end(true);
      env01.end(true);
    }
  });

  it('3. delivers QoS 0 status retain, QoS 1 climate, and QoS 2 biometric transport messages', async () => {
    assert.ok(ING_PASS && ENV01_PASS && BIO01_PASS, 'Define credenciales MQTT_* en entorno');

    const sub = await connectClient('svc-ingestion', ING_PASS, { clientId: `qa-qos-sub-${Date.now()}` });
    const env01 = await connectClient('env-01', ENV01_PASS, { clientId: `qa-qos-env01-${Date.now()}` });
    const bio01 = await connectClient('bio-01', BIO01_PASS, { clientId: `qa-qos-bio01-${Date.now()}` });

    try {
      const received = new Set<string>();
      await new Promise<void>((resolve, reject) => {
        sub.subscribe(
          {
            'aureakakao/mch/climate/env-01/status': { qos: 0 },
            'aureakakao/mch/climate/env-01/telemetry': { qos: 1 },
            'aureakakao/mch/biometric/bio-01/event': { qos: 2 },
          },
          (err) => (err ? reject(err) : resolve()),
        );
      });
      sub.on('message', (topic) => received.add(topic));

      const climateId = crypto.randomUUID();
      const bioId = crypto.randomUUID();

      await new Promise<void>((resolve, reject) => {
        env01.publish(
          'aureakakao/mch/climate/env-01/status',
          JSON.stringify({
            device_id: 'env-01',
            site_id: 'SEDE-MCH',
            status: 'online',
            timestamp: new Date().toISOString(),
          }),
          { qos: 0, retain: true },
          (err) => (err ? reject(err) : resolve()),
        );
      });

      await new Promise<void>((resolve, reject) => {
        env01.publish(
          'aureakakao/mch/climate/env-01/telemetry',
          JSON.stringify({
            message_id: climateId,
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
            message_id: bioId,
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

      await new Promise((r) => setTimeout(r, 900));
      assert.ok(received.has('aureakakao/mch/climate/env-01/status'));
      assert.ok(received.has('aureakakao/mch/climate/env-01/telemetry'));
      assert.ok(received.has('aureakakao/mch/biometric/bio-01/event'));
      evidenceResults.push({
        test: 'pubsub_qos_0_1_2',
        status: 'PASS',
        details: { climate_message_id: climateId, bio_transport_message_id: bioId, qos_verified: [0, 1, 2] },
      });
    } finally {
      sub.end(true);
      env01.end(true);
      bio01.end(true);
    }
  });

  it('4. publishes retained LWT offline on abrupt TCP disconnect', async () => {
    assert.ok(ING_PASS && (ENV03_PASS || ENV01_PASS), 'Define credenciales MQTT para prueba LWT');
    const lwtUser = ENV03_PASS ? 'env-03' : 'env-01';
    const lwtPass = ENV03_PASS || ENV01_PASS;
    const lwtSite = lwtUser === 'env-03' ? 'SEDE-UIO' : 'SEDE-MCH';
    const lwtSlug = lwtUser === 'env-03' ? 'uio' : 'mch';
    const statusTopic = `aureakakao/${lwtSlug}/climate/${lwtUser}/status`;

    const sub = await connectClient('svc-ingestion', ING_PASS, { clientId: `qa-lwt-sub-${Date.now()}` });
    const dev = await connectClient(lwtUser, lwtPass, {
      clientId: `qa-lwt-dev-${Date.now()}`,
      keepalive: 2,
      will: {
        topic: statusTopic,
        payload: Buffer.from(
          JSON.stringify({
            device_id: lwtUser,
            site_id: lwtSite,
            status: 'offline',
            timestamp: new Date().toISOString(),
          }),
        ),
        qos: 0,
        retain: true,
      },
    });

    try {
      let sawOfflineLwt = false;
      await new Promise<void>((resolve, reject) => {
        sub.subscribe(statusTopic, { qos: 0 }, (err) => (err ? reject(err) : resolve()));
      });
      sub.on('message', (topic, buf) => {
        if (topic === statusTopic && buf.toString('utf8').includes('"offline"')) {
          sawOfflineLwt = true;
        }
      });

      // Corte TCP abrupto sin paquete MQTT DISCONNECT
      dev.stream.destroy();
      await new Promise((r) => setTimeout(r, 4500));

      assert.equal(sawOfflineLwt, true, 'EMQX debio emitir LWT offline tras corte TCP abrupto');
      evidenceResults.push({
        test: 'lwt_abrupt_disconnect',
        status: 'PASS',
        details: { device_id: lwtUser, status_topic: statusTopic, lwt_offline_received: true },
      });
    } finally {
      sub.end(true);
      dev.end(true);
    }
  });

  it('5. preserves persistent session (clean_start=false) and delivers queued QoS 1 message on reconnect', async () => {
    assert.ok(ING_PASS && ENV01_PASS, 'Define credenciales MQTT_INGESTION_PASSWORD y MQTT_DEVICE_ENV01_PASSWORD');
    const persistentId = `qa-persist-sub-${Date.now()}`;
    const targetTopic = 'aureakakao/mch/climate/env-01/telemetry';
    const offlineMsgId = crypto.randomUUID();

    // 1. Conectar con clean=false y suscribir, luego desconectar limpiamente
    const sub1 = await connectClient('svc-ingestion', ING_PASS, {
      clientId: persistentId,
      clean: false,
      properties: { sessionExpiryInterval: 120 },
    });
    await new Promise<void>((resolve, reject) => {
      sub1.subscribe(targetTopic, { qos: 1 }, (err) => (err ? reject(err) : resolve()));
    });
    await new Promise<void>((resolve) => sub1.end(false, {}, () => resolve()));

    // 2. Publicar QoS 1 mientras el suscriptor esta desconectado
    const pub = await connectClient('env-01', ENV01_PASS, { clientId: `qa-persist-pub-${Date.now()}` });
    try {
      await new Promise<void>((resolve, reject) => {
        pub.publish(
          targetTopic,
          JSON.stringify({
            message_id: offlineMsgId,
            device_id: 'env-01',
            site_id: 'SEDE-MCH',
            warehouse_id: 'BOD-MCH-A',
            timestamp: new Date().toISOString(),
            temperature_c: 19.2,
            humidity_pct: 56.5,
            replayed: false,
          }),
          { qos: 1 },
          (err) => (err ? reject(err) : resolve()),
        );
      });
    } finally {
      pub.end(true);
    }

    // 3. Reconectar con el mismo clientId y clean=false -> debe recibir el mensaje en cola
    let recovered = false;
    const sub2 = await connectClient('svc-ingestion', ING_PASS, {
      clientId: persistentId,
      clean: false,
      properties: { sessionExpiryInterval: 0 },
    });
    try {
      sub2.on('message', (_topic, buf) => {
        if (buf.toString('utf8').includes(offlineMsgId)) {
          recovered = true;
        }
      });
      await new Promise((r) => setTimeout(r, 1200));
      assert.equal(recovered, true, 'La sesion persistente MQTT 5 debio entregar el mensaje QoS 1 al reconectar');
      evidenceResults.push({
        test: 'persistent_session_reconnect',
        status: 'PASS',
        details: { client_id: persistentId, queued_message_id: offlineMsgId, recovered: true },
      });
    } finally {
      sub2.end(true);
    }
  });
});
