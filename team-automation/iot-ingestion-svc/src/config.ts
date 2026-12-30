import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HEALTH_PORT: z.coerce.number().int().min(1024).max(65535).default(4010),
  MQTT_BROKER_URL: z.string().min(1).default('mqtt://localhost:1883'),
  MQTT_INGESTION_USER: z.string().min(1).default('svc-ingestion'),
  MQTT_INGESTION_PASSWORD: z.string().default(''),
  MQTT_CA_CERT_PATH: z.string().optional().default(''),
  MQTT_REJECT_UNAUTHORIZED: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false'),
  DATABASE_URL: z.string().min(1).default('postgresql://localhost:5432/kakao_nexus'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  DEDUP_TTL_SECONDS: z.coerce.number().int().min(60).max(604800).default(86400),
  RABBITMQ_URL: z.string().min(1).default('amqp://localhost:5672'),
  BACKEND_API_URL: z.string().url().default('http://localhost:4000/api/v1'),
  INTERNAL_API_KEY: z.string().default(''),
  BACKEND_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(5000),
  LATE_TELEMETRY_THRESHOLD_SECONDS: z.coerce.number().int().min(30).max(86400).default(300),
  RUN_DDL_ON_BOOT: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() !== 'false'),
});

export type IngestionConfig = z.infer<typeof EnvSchema>;

export function loadIngestionConfig(env: NodeJS.ProcessEnv = process.env): IngestionConfig {
  return EnvSchema.parse(env);
}
