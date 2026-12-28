import { createHash, randomUUID } from 'crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infra/prisma/prisma.service';

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'KakaoNexusDemo2026!';
const INTERNAL_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-api-key-kakao-nexus-local';
const DEMO_BIO_HASH = `sha256:${createHash('sha256').update('AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE').digest('hex')}`;

describe('KAKAO NEXUS Core Integration Flows (Real PG 18 + Redis)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let ggToken: string;
  let mchToken: string;
  let uioToken: string;
  let auditorToken: string;

  async function login(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: DEMO_PASSWORD })
      .expect(201);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    adminToken = await login('admin@aureakakao.ec');
    ggToken = await login('gerencia@aureakakao.ec');
    mchToken = await login('gerente.mch@aureakakao.ec');
    uioToken = await login('gerente.uio@aureakakao.ec');
    auditorToken = await login('auditor@aureakakao.ec');

    // Asegurar estado limpio de demo al iniciar
    await request(app.getHttpServer())
      .post('/api/v1/chaos/reset-demo')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
  });

  afterAll(async () => {
    // Dejar datos demo limpios para la defensa
    await request(app.getHttpServer())
      .post('/api/v1/chaos/reset-demo')
      .set('Authorization', `Bearer ${adminToken}`);
    await app.close();
  });

  it('Concurrencia FOR UPDATE: 20 compras simultáneas sobre stock=5 -> 5 éxitos (201), 15 conflictos (409), stock final=0', async () => {
    const saleBody = {
      siteId: 'SEDE-MCH',
      customerId: 'CLI-B2B-001',
      items: [{ warehouseId: 'BOD-MCH-A', batchId: 'QR-DEMO-CONC-001', qty: 1 }],
    };

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app.getHttpServer())
          .post('/api/v1/erp/sales')
          .set('Authorization', `Bearer ${mchToken}`)
          .set('Idempotency-Key', `int-conc-${randomUUID()}-${i}`)
          .send(saleBody),
      ),
    );

    const created = responses.filter((r) => r.status === 201).length;
    const conflicts = responses.filter((r) => r.status === 409).length;

    expect(created).toBe(5);
    expect(conflicts).toBe(15);

    const batch = await prisma.batch.findUniqueOrThrow({ where: { qrCode: 'QR-DEMO-CONC-001' } });
    const stock = await prisma.inventoryStock.findUniqueOrThrow({
      where: { warehouseId_batchId: { warehouseId: 'BOD-MCH-A', batchId: batch.id } },
    });
    expect(Number(stock.qtyOnHand)).toBe(0);
  });

  it('Idempotencia: reintento con misma Idempotency-Key devuelve HTTP 200 idéntico y 1 solo movimiento kardex; payload distinto -> 409', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/chaos/reset-demo')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    const key = `int-idemp-${randomUUID()}`;
    const payload = {
      siteId: 'SEDE-MCH',
      customerId: 'CLI-B2B-001',
      items: [{ warehouseId: 'BOD-MCH-A', batchId: 'QR-DEMO-CONC-001', qty: 1 }],
    };

    const first = await request(app.getHttpServer())
      .post('/api/v1/erp/sales')
      .set('Authorization', `Bearer ${mchToken}`)
      .set('Idempotency-Key', key)
      .send(payload)
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/v1/erp/sales')
      .set('Authorization', `Bearer ${mchToken}`)
      .set('Idempotency-Key', key)
      .send(payload)
      .expect(200);

    expect(second.body.id).toBe(first.body.id);
    expect(second.headers['x-idempotency-replayed']).toBe('true');

    const kardexCount = await prisma.stockMovement.count({
      where: { referenceType: 'sales_orders', referenceId: first.body.id },
    });
    expect(kardexCount).toBe(1);

    // Misma key con distinto payload -> 409
    await request(app.getHttpServer())
      .post('/api/v1/erp/sales')
      .set('Authorization', `Bearer ${mchToken}`)
      .set('Idempotency-Key', key)
      .send({
        ...payload,
        items: [{ warehouseId: 'BOD-MCH-A', batchId: 'QR-DEMO-CONC-001', qty: 2 }],
      })
      .expect(409);
  });

  it('Cuarentena IoT (R-CLIM-01): pone lote en CUARENTENA_CALIDAD, bloquea venta (409) y crea reorder_suggestion', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/internal/iot/quarantine')
      .set('x-internal-api-key', INTERNAL_KEY)
      .send({
        message_id: randomUUID(),
        rule_code: 'R-CLIM-01',
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        temperature_c: 28.5,
        humidity_pct: 72.0,
        reason: 'Excursión térmica detectada en test integración',
        timestamp: new Date().toISOString(),
      })
      .expect(201);

    expect(res.body.quarantinedBatches).toBeGreaterThanOrEqual(1);
    expect(res.body.suggestionsCreated).toBeGreaterThanOrEqual(1);

    await request(app.getHttpServer())
      .post('/api/v1/erp/sales')
      .set('Authorization', `Bearer ${mchToken}`)
      .set('Idempotency-Key', `int-quarantine-sale-${randomUUID()}`)
      .send({
        siteId: 'SEDE-MCH',
        customerId: 'CLI-B2B-001',
        items: [{ warehouseId: 'BOD-MCH-A', batchId: 'QR-DEMO-CONC-001', qty: 1 }],
      })
      .expect(409);
  });

  it('Firma biométrica (R-BIO-03) + SoD: aprueba APR-2027-0042 y actualiza OC-2027-0042 a APROBADA', async () => {
    const signRes = await request(app.getHttpServer())
      .post('/api/v1/internal/approvals/biometric-sign')
      .set('x-internal-api-key', INTERNAL_KEY)
      .send({
        message_id: randomUUID(),
        device_id: 'bio-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        approval_id: 'APR-2027-0042',
        employee_code: 'EMP-GER-001',
        template_hash: DEMO_BIO_HASH,
        confidence: 95,
        timestamp: new Date().toISOString(),
      })
      .expect(201);

    expect(signRes.body.verificationMethod).toBe('BIOMETRIC_PHYSICAL');

    const po = await prisma.purchaseOrder.findUniqueOrThrow({ where: { poNumber: 'OC-2027-0042' } });
    expect(po.status).toBe('APROBADA');
  });

  it('Autorización negativa (403) y registro en audit_logs: cross-sede, AUDITOR POST, SoD y AI Tool cross-sede', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/chaos/reset-demo')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .get('/api/v1/sites/SEDE-MCH/warehouses')
      .set('Authorization', `Bearer ${uioToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/approvals/APR-2027-0042/decide')
      .set('Authorization', `Bearer ${mchToken}`)
      .send({ decision: 'APROBADA' })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/ai-tools/kpis?site_id=SEDE-MCH')
      .set('Authorization', `Bearer ${uioToken}`)
      .expect(403);

    const denials = await prisma.auditLog.count({ where: { action: 'ACCESS_DENIED' } });
    expect(denials).toBeGreaterThanOrEqual(4);
  });

  it('Documents SHA-256 + AI Proxy degradación controlada (503 fallback)', async () => {
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${mchToken}`)
      .attach('file', pngBuffer, { filename: 'evidencia.png', contentType: 'image/png' })
      .expect(201);

    expect(uploadRes.body.sha256Hash).toMatch(/^[a-f0-9]{64}$/);

    await request(app.getHttpServer())
      .post('/api/v1/documents/upload')
      .set('Authorization', `Bearer ${mchToken}`)
      .attach('file', Buffer.from('bad'), { filename: 'malware.exe', contentType: 'application/x-msdownload' })
      .expect(400);

    // Circuit Breaker degradación controlada
    await request(app.getHttpServer())
      .post('/api/v1/chaos/toggle-ai-circuit')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ state: 'OPEN' })
      .expect(201);

    const aiRes = await request(app.getHttpServer())
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${ggToken}`)
      .send({ question: '¿Cuál es el margen bruto?' })
      .expect(503);

    expect(aiRes.body.message?.fallback ?? aiRes.body.fallback).toBe(true);

    // Dashboard 10 KPIs
    const kpiRes = await request(app.getHttpServer())
      .get('/api/v1/dashboard/kpis')
      .set('Authorization', `Bearer ${ggToken}`)
      .expect(200);
    expect(kpiRes.body.kpis.length).toBe(10);
  });
});
