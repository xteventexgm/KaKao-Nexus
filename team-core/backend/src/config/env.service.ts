import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvConfig } from './env.schema';

@Injectable()
export class EnvService {
  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  get nodeEnv(): EnvConfig['NODE_ENV'] {
    return this.config.get('NODE_ENV', { infer: true });
  }

  get port(): number {
    return this.config.get('PORT', { infer: true });
  }

  get allowedOrigins(): string[] {
    return this.config
      .get('ALLOWED_ORIGINS', { infer: true })
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  }

  get databaseUrl(): string {
    return this.config.get('DATABASE_URL', { infer: true });
  }

  get redisUrl(): string {
    return this.config.get('REDIS_URL', { infer: true });
  }

  get rabbitmqUrl(): string {
    return this.config.get('RABBITMQ_URL', { infer: true });
  }

  get internalApiKey(): string {
    return this.config.get('INTERNAL_API_KEY', { infer: true });
  }

  get oidcIssuerUrl(): string | undefined {
    const url = this.config.get('OIDC_ISSUER_URL', { infer: true });
    if (!url || url.includes('auth.example.com')) {
      return undefined;
    }
    return url.replace(/\/$/, '');
  }

  get jwtSecret(): string {
    return this.config.get('JWT_SECRET', { infer: true });
  }

  get jwtExpiresIn(): string {
    return this.config.get('JWT_EXPIRES_IN', { infer: true });
  }

  get logLevel(): string {
    return this.config.get('LOG_LEVEL', { infer: true });
  }

  get otelServiceName(): string {
    return this.config.get('OTEL_SERVICE_NAME', { infer: true });
  }

  get aiAssistantUrl(): string {
    return this.config.get('AI_ASSISTANT_URL', { infer: true }).replace(/\/$/, '');
  }

  get aiTimeoutMs(): number {
    return this.config.get('AI_TIMEOUT_MS', { infer: true });
  }

  get uploadDir(): string {
    return this.config.get('UPLOAD_DIR', { infer: true });
  }

  get requireReceptionDocument(): boolean {
    return Boolean(this.config.get('REQUIRE_RECEPTION_DOCUMENT', { infer: true }));
  }
}
