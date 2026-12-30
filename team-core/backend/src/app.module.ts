import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { validateEnv } from './config/env.schema';
import { EnvModule } from './config/env.module';
import { CommonModule } from './common/common.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { RedisModule } from './infra/redis/redis.module';
import { RabbitMqModule } from './infra/rabbitmq/rabbitmq.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { SitesModule } from './modules/sites/sites.module';
import { HealthModule } from './modules/health/health.module';
import { RulesModule } from './modules/rules/rules.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { IotBridgeModule } from './modules/iot-bridge/iot-bridge.module';
import { CrmModule } from './modules/crm/crm.module';
import { ErpModule } from './modules/erp/erp.module';
import { ScmModule } from './modules/scm/scm.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { AiProxyModule } from './modules/ai-proxy/ai-proxy.module';
import { ChaosModule } from './modules/chaos/chaos.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { AuditorReadOnlyGuard } from './common/guards/auditor-readonly.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { SiteScopeGuard } from './common/guards/site-scope.guard';
import { TraceIdMiddleware } from './common/middleware/trace-id.middleware';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        redact: ['req.headers.authorization', 'req.headers["x-internal-api-key"]', 'req.body.password'],
        customProps: (req) => {
          const typed = req as { traceId?: string; user?: { sub?: string; siteId?: string | null } };
          return {
            service: process.env.OTEL_SERVICE_NAME ?? 'kakao-nexus-backend',
            trace_id: typed.traceId ?? req.headers['x-trace-id'] ?? undefined,
            user_id: typed.user?.sub ?? undefined,
            site_id: typed.user?.siteId ?? undefined,
          };
        },
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    EnvModule,
    CommonModule,
    PrismaModule,
    RedisModule,
    RabbitMqModule,
    AuditModule,
    AuthModule,
    SitesModule,
    RulesModule,
    ApprovalsModule,
    IotBridgeModule,
    CrmModule,
    ErpModule,
    ScmModule,
    DocumentsModule,
    AiProxyModule,
    ChaosModule,
    AlertsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AuditorReadOnlyGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: SiteScopeGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(TraceIdMiddleware).forRoutes('*');
  }
}
