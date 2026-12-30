import 'dotenv/config';
import {
  SITE_TO_TOPIC_SLUG,
  buildMqttTopic,
  type DeviceCategory,
  type SiteId,
} from '@kakao-nexus/contracts';
import { z } from 'zod';

export interface VirtualDeviceSpec {
  deviceId: string;
  category: Exclude<DeviceCategory, 'biometric'>;
  siteId: SiteId;
  warehouseId: string;
  passwordEnvKey: string;
  channel: 'telemetry' | 'event';
  baselineTempC?: number;
  baselineHumidityPct?: number;
  baselineHopperPct?: number;
}

/**
 * Catalogo exacto alineado con team-core/backend/prisma/seed.ts y DOC-03 §3.1.
 */
export const VIRTUAL_DEVICES: readonly VirtualDeviceSpec[] = [
  {
    deviceId: 'env-01',
    category: 'climate',
    siteId: 'SEDE-MCH',
    warehouseId: 'BOD-MCH-A',
    passwordEnvKey: 'MQTT_DEVICE_ENV01_PASSWORD',
    channel: 'telemetry',
    baselineTempC: 19.4,
    baselineHumidityPct: 57.5,
  },
  {
    deviceId: 'env-02',
    category: 'climate',
    siteId: 'SEDE-GYE',
    warehouseId: 'BOD-GYE-PT',
    passwordEnvKey: 'MQTT_DEVICE_ENV02_PASSWORD',
    channel: 'telemetry',
    baselineTempC: 19.8,
    baselineHumidityPct: 58.2,
  },
  {
    deviceId: 'env-03',
    category: 'climate',
    siteId: 'SEDE-UIO',
    warehouseId: 'BOD-UIO-BQ',
    passwordEnvKey: 'MQTT_DEVICE_ENV03_PASSWORD',
    channel: 'telemetry',
    baselineTempC: 18.2,
    baselineHumidityPct: 55.0,
  },
  {
    deviceId: 'door-01',
    category: 'door',
    siteId: 'SEDE-MCH',
    warehouseId: 'BOD-MCH-A',
    passwordEnvKey: 'MQTT_DEVICE_DOOR01_PASSWORD',
    channel: 'event',
  },
  {
    deviceId: 'door-02',
    category: 'door',
    siteId: 'SEDE-UIO',
    warehouseId: 'BOD-UIO-BQ',
    passwordEnvKey: 'MQTT_DEVICE_DOOR02_PASSWORD',
    channel: 'event',
  },
  {
    deviceId: 'stock-01',
    category: 'stock',
    siteId: 'SEDE-GYE',
    warehouseId: 'BOD-GYE-TL',
    passwordEnvKey: 'MQTT_DEVICE_STOCK01_PASSWORD',
    channel: 'event',
    baselineHopperPct: 72.0,
  },
] as const;

export function getDeviceTopics(spec: VirtualDeviceSpec) {
  const slug = SITE_TO_TOPIC_SLUG[spec.siteId];
  return {
    data: buildMqttTopic(slug, spec.category, spec.deviceId, spec.channel),
    status: buildMqttTopic(slug, spec.category, spec.deviceId, 'status'),
    cmd: buildMqttTopic(slug, spec.category, spec.deviceId, 'cmd'),
  };
}

export function findDeviceSpec(deviceId: string): VirtualDeviceSpec {
  const found = VIRTUAL_DEVICES.find((d) => d.deviceId === deviceId);
  if (!found) {
    throw new Error(
      `Dispositivo desconocido '${deviceId}'. Validos: ${VIRTUAL_DEVICES.map((d) => d.deviceId).join(', ')}`,
    );
  }
  return found;
}

const SimEnvSchema = z.object({
  MQTT_BROKER_URL: z.string().min(1).default('mqtt://localhost:1883'),
  MQTT_CA_CERT_PATH: z.string().optional().default(''),
  MQTT_REJECT_UNAUTHORIZED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false'),
  CLIMATE_INTERVAL_MS: z.coerce.number().int().min(1000).max(60000).default(5000),
  STOCK_INTERVAL_MS: z.coerce.number().int().min(2000).max(120000).default(15000),
  HEARTBEAT_INTERVAL_MS: z.coerce.number().int().min(5000).max(300000).default(30000),
});

export type SimConfig = z.infer<typeof SimEnvSchema> & {
  devicePasswords: Record<string, string>;
};

export function loadSimConfig(env: NodeJS.ProcessEnv = process.env): SimConfig {
  const base = SimEnvSchema.parse(env);
  const devicePasswords: Record<string, string> = {};
  for (const dev of VIRTUAL_DEVICES) {
    devicePasswords[dev.deviceId] = env[dev.passwordEnvKey] ?? '';
  }
  return { ...base, devicePasswords };
}
