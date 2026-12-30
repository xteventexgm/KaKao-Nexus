import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEVICE_ROOT = path.resolve(__dirname, '..');

const EnvSchema = z.object({
  DEVICE_ID: z.string().min(3).max(64).default('bio-01'),
  SITE_ID: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']).default('SEDE-MCH'),
  WAREHOUSE_ID: z.string().min(3).max(64).default('BOD-MCH-A'),
  FIRMWARE_VERSION: z.string().max(32).default('secugen-pc-bridge-1.0.0'),
  MQTT_BROKER_URL: z.string().min(1).default('mqtt://localhost:1883'),
  MQTT_USERNAME: z.string().min(1).default('bio-01'),
  MQTT_PASSWORD: z.string().default(''),
  MQTT_CA_CERT_PATH: z.string().optional().default(''),
  MQTT_REJECT_UNAUTHORIZED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false'),
  SCAN_TIMEOUT_MS: z.coerce.number().int().min(3000).max(60000).default(15000),
  SCAN_MIN_QUALITY: z.coerce.number().int().min(10).max(100).default(50),
  SECURITY_LEVEL: z
    .enum(['LOWEST', 'LOWER', 'LOW', 'BELOW_NORMAL', 'NORMAL', 'ABOVE_NORMAL', 'HIGH', 'HIGHER', 'HIGHEST'])
    .default('NORMAL'),
  HEARTBEAT_INTERVAL_MS: z.coerce.number().int().min(5000).max(300000).default(30000),
  FAILURE_WINDOW_MS: z.coerce.number().int().min(10000).max(600000).default(120000),
  DEFAULT_APPROVAL_ID: z.string().min(1).max(64).default('APR-2027-0042'),
  SQLITE_DB_PATH: z.string().default('./data/bio01.sqlite'),
  BACKEND_API_URL: z.string().url().default('http://localhost:4000/api/v1'),
});

export type BioConfig = z.infer<typeof EnvSchema> & {
  resolvedSqlitePath: string;
  helperExePath: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): BioConfig {
  const parsed = EnvSchema.parse(env);
  const resolvedSqlitePath = path.isAbsolute(parsed.SQLITE_DB_PATH)
    ? parsed.SQLITE_DB_PATH
    : path.resolve(DEVICE_ROOT, parsed.SQLITE_DB_PATH);

  const helperExePath = path.resolve(
    DEVICE_ROOT,
    'hardware/SecuGenHelper/bin/x64/Release/net8.0-windows/SecuGenHelper.exe',
  );

  return {
    ...parsed,
    resolvedSqlitePath,
    helperExePath,
  };
}
