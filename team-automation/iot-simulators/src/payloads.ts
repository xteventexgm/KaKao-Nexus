import crypto from 'node:crypto';
import fs from 'node:fs';
import mqtt, { type IClientOptions, type MqttClient } from 'mqtt';
import {
  ClimateTelemetryPayloadSchema,
  DeviceStatusPayloadSchema,
  DoorStockEventPayloadSchema,
  MQTT_QOS,
  type ClimateTelemetryPayload,
  type DoorStockEventPayload,
} from '@kakao-nexus/contracts';
import { getDeviceTopics, type SimConfig, type VirtualDeviceSpec } from './devices.js';

export function buildClimatePayload(
  spec: VirtualDeviceSpec,
  overrides: Partial<ClimateTelemetryPayload> = {},
): ClimateTelemetryPayload {
  const jitterT = (Math.random() - 0.5) * 0.8;
  const jitterH = (Math.random() - 0.5) * 2.4;
  return ClimateTelemetryPayloadSchema.parse({
    message_id: crypto.randomUUID(),
    device_id: spec.deviceId,
    site_id: spec.siteId,
    warehouse_id: spec.warehouseId,
    timestamp: new Date().toISOString(),
    temperature_c: Number(((spec.baselineTempC ?? 19.0) + jitterT).toFixed(2)),
    humidity_pct: Number(((spec.baselineHumidityPct ?? 57.0) + jitterH).toFixed(2)),
    battery_pct: Number((92 + Math.random() * 7).toFixed(1)),
    replayed: false,
    ...overrides,
  });
}

export function buildDoorPayload(
  spec: VirtualDeviceSpec,
  eventType: 'DOOR_OPEN' | 'DOOR_CLOSE',
  doorOpenSeconds: number,
  overrides: Partial<DoorStockEventPayload> = {},
): DoorStockEventPayload {
  return DoorStockEventPayloadSchema.parse({
    message_id: crypto.randomUUID(),
    device_id: spec.deviceId,
    site_id: spec.siteId,
    warehouse_id: spec.warehouseId,
    timestamp: new Date().toISOString(),
    event_type: eventType,
    door_open_seconds: doorOpenSeconds,
    replayed: false,
    ...overrides,
  });
}

export function buildHopperPayload(
  spec: VirtualDeviceSpec,
  hopperLevelPct: number,
  overrides: Partial<DoorStockEventPayload> = {},
): DoorStockEventPayload {
  return DoorStockEventPayloadSchema.parse({
    message_id: crypto.randomUUID(),
    device_id: spec.deviceId,
    site_id: spec.siteId,
    warehouse_id: spec.warehouseId,
    timestamp: new Date().toISOString(),
    event_type: 'HOPPER_LEVEL',
    hopper_level_pct: Number(hopperLevelPct.toFixed(1)),
    replayed: false,
    ...overrides,
  });
}

export function connectDeviceClient(
  spec: VirtualDeviceSpec,
  config: SimConfig,
  clientIdSuffix = 'sim',
): Promise<MqttClient> {
  const topics = getDeviceTopics(spec);
  const password = config.devicePasswords[spec.deviceId] ?? '';

  const lwt = DeviceStatusPayloadSchema.parse({
    device_id: spec.deviceId,
    site_id: spec.siteId,
    status: 'offline',
    timestamp: new Date().toISOString(),
    firmware_version: 'sim-1.0.0',
  });

  const opts: IClientOptions = {
    protocolVersion: 5,
    clientId: `kakao-${spec.deviceId}-${clientIdSuffix}`,
    username: spec.deviceId,
    password,
    clean: true,
    reconnectPeriod: 3000,
    connectTimeout: 8000,
    keepalive: 20,
    will: {
      topic: topics.status,
      payload: Buffer.from(JSON.stringify(lwt), 'utf8'),
      qos: MQTT_QOS.STATUS,
      retain: true,
    },
  };

  if (config.MQTT_BROKER_URL.startsWith('mqtts://')) {
    opts.rejectUnauthorized = config.MQTT_REJECT_UNAUTHORIZED;
    if (config.MQTT_CA_CERT_PATH && fs.existsSync(config.MQTT_CA_CERT_PATH)) {
      opts.ca = fs.readFileSync(config.MQTT_CA_CERT_PATH);
    }
  }

  return new Promise((resolve, reject) => {
    const client = mqtt.connect(config.MQTT_BROKER_URL, opts);
    const onConnect = () => {
      client.off('error', onError);
      const online = DeviceStatusPayloadSchema.parse({
        device_id: spec.deviceId,
        site_id: spec.siteId,
        status: 'online',
        timestamp: new Date().toISOString(),
        firmware_version: 'sim-1.0.0',
      });
      client.publish(topics.status, JSON.stringify(online), { qos: MQTT_QOS.STATUS, retain: true });
      resolve(client);
    };
    const onError = (err: Error) => {
      client.off('connect', onConnect);
      client.end(true);
      reject(err);
    };
    client.once('connect', onConnect);
    client.once('error', onError);
  });
}

export function publishAsync(
  client: MqttClient,
  topic: string,
  payload: string,
  qos: 0 | 1 | 2,
  retain = false,
): Promise<void> {
  return new Promise((resolve, reject) => {
    client.publish(topic, payload, { qos, retain }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}
