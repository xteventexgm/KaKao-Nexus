import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  TZ: z.string().default('America/Guayaquil'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:8081'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  RABBITMQ_URL: z.string().default('amqp://localhost:5672'),
  INTERNAL_API_KEY: z.string().min(8).default('dev-internal-api-key-change-me'),
  OIDC_ISSUER_URL: z.string().optional(),
  OIDC_CLIENT_ID: z.string().optional(),
  JWT_SECRET: z.string().min(16).default('dev-jwt-secret-min-32-chars-change-me'),
  JWT_EXPIRES_IN: z.string().default('1h'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  OTEL_SERVICE_NAME: z.string().default('kakao-nexus-backend'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  AI_ASSISTANT_URL: z.string().default('http://localhost:8001'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(4000),
  UPLOAD_DIR: z.string().default('./tmp/uploads'),
  REQUIRE_RECEPTION_DOCUMENT: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  RUN_SEED_ON_BOOT: z.string().optional(),
});

export type EnvConfig = z.infer<typeof EnvSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = EnvSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Configuración de entorno inválida: ${details}`);
  }
  return parsed.data;
}
