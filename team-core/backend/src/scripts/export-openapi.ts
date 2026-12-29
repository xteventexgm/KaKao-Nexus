import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../app.module';

async function exportOpenApi() {
  process.env.DATABASE_URL ??= 'postgresql://placeholder:placeholder@localhost:5432/kakao_nexus?schema=public';
  process.env.JWT_SECRET ??= 'openapi-export-placeholder-secret-32chars';

  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
    .setTitle('KAKAO NEXUS — API Core SIG')
    .setDescription('Especificación OpenAPI 3.1 exportada automáticamente desde NestJS 11.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-internal-api-key', in: 'header' }, 'internal-api-key')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  const outputPath = resolve(__dirname, '../../../../packages/contracts/openapi.json');
  writeFileSync(outputPath, JSON.stringify(document, null, 2), 'utf8');

  await app.close();
  console.log(`OpenAPI exportado en ${outputPath}`);
  process.exit(0);
}

void exportOpenApi().catch((err) => {
  console.error('Error exportando OpenAPI:', err);
  process.exit(1);
});
