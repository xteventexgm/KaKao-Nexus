import './instrumentation';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { EnvService } from './config/env.service';

export function buildOpenApiDocument(app: Awaited<ReturnType<typeof NestFactory.create>>) {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('KAKAO NEXUS — API Core SIG')
    .setDescription(
      'API REST transaccional multi-sede para Aurea Kakao S.A. (Auth/RBAC/SoD, Sedes, CRM, ERP, SCM, Workflow, Documentos, Auditoría e IoT Bridge).',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-internal-api-key', in: 'header' }, 'internal-api-key')
    .build();

  return SwaggerModule.createDocument(app, swaggerConfig);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);
  const env = app.get(EnvService);

  app.useLogger(logger);
  app.use(helmet());
  app.enableCors({
    origin: env.allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Trace-Id', 'x-internal-api-key'],
  });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const document = buildOpenApiDocument(app);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(env.port);
  logger.log(`KAKAO NEXUS Backend escuchando en http://localhost:${env.port}/api/v1`);
  logger.log(`Swagger OpenAPI 3.1 disponible en http://localhost:${env.port}/api/docs`);
}

if (require.main === module) {
  void bootstrap();
}
