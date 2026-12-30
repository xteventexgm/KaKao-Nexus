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
  let bodegaToken: string;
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
    bodegaToken = await login('bodega.mch@aureakakao.ec');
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

    // Dashboard 10 KPIs (verifica hasData y denominator)
    const kpiRes = await request(app.getHttpServer())
      .get('/api/v1/dashboard/kpis')
      .set('Authorization', `Bearer ${ggToken}`)
      .expect(200);
    expect(kpiRes.body.kpis.length).toBe(10);
    expect(kpiRes.body.kpis[0]).toHaveProperty('hasData');
    expect(kpiRes.body.kpis[0]).toHaveProperty('denominator');
  });

  it('Propuestas Frontend + QA H-04/H-06: public QR, alerts GET/acknowledge, request-release, CRM PATCH, documents GET y push-token', async () => {
    // 1. Endpoint público QR sin JWT ni precios/costos
    const pubQr = await request(app.getHttpServer())
      .get('/api/v1/public/batches/QR-DEMO-CONC-001')
      .expect(200);
    expect(pubQr.body.qrCode).toBe('QR-DEMO-CONC-001');
    expect(pubQr.body).toHaveProperty('climateSummary');
    expect(pubQr.body.unitPriceUsd).toBeUndefined();
    expect(pubQr.body.unitCostUsd).toBeUndefined();

    // 2. H-04: aislamiento de sede en GET /erp/batches/:qr y /erp/kardex
    await request(app.getHttpServer())
      .get('/api/v1/erp/batches/QR-DEMO-CONC-001')
      .set('Authorization', `Bearer ${uioToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/erp/kardex?warehouse_id=BOD-MCH-A')
      .set('Authorization', `Bearer ${uioToken}`)
      .expect(403);

    // 3. Alertas GET (desde OPERADOR_BODEGA sin 403) y PATCH acknowledge
    const alertList = await request(app.getHttpServer())
      .get('/api/v1/alerts')
      .set('Authorization', `Bearer ${bodegaToken}`)
      .expect(200);
    expect(alertList.body.items.length).toBeGreaterThanOrEqual(1);
    const alertId = alertList.body.items[0].id as string;

    const ackRes = await request(app.getHttpServer())
      .patch(`/api/v1/alerts/${alertId}/acknowledge`)
      .set('Authorization', `Bearer ${bodegaToken}`)
      .expect(200);
    expect(ackRes.body.status).toBe('RECONOCIDA');

    // 4. H-06: solicitud explícita de liberación de cuarentena
    await request(app.getHttpServer())
      .post('/api/v1/internal/iot/quarantine')
      .set('x-internal-api-key', INTERNAL_KEY)
      .send({
        message_id: randomUUID(),
        rule_code: 'R-CLIM-01',
        device_id: 'env-01',
        site_id: 'SEDE-MCH',
        warehouse_id: 'BOD-MCH-A',
        temperature_c: 29.0,
        humidity_pct: 75.0,
        reason: 'Cuarentena para test request-release',
        timestamp: new Date().toISOString(),
      })
      .expect(201);

    const releaseReq = await request(app.getHttpServer())
      .post('/api/v1/erp/batches/QR-DEMO-CONC-001/request-release')
      .set('Authorization', `Bearer ${bodegaToken}`)
      .send({ reason: 'Inspección física satisfactoria, listo para liberación' });
    if (releaseReq.status === 409) {
      // Idempotencia entre ejecuciones sobre volumen Docker persistente
      const demoBatch = await prisma.batch.findUniqueOrThrow({ where: { qrCode: 'QR-DEMO-CONC-001' } });
      await prisma.approvalRequest.deleteMany({
        where: {
          approvalType: 'LIBERACION_CUARENTENA',
          entityType: 'batches',
          entityId: demoBatch.id,
          status: 'PENDIENTE',
        },
      });
      const retryRelease = await request(app.getHttpServer())
        .post('/api/v1/erp/batches/QR-DEMO-CONC-001/request-release')
        .set('Authorization', `Bearer ${bodegaToken}`)
        .send({ reason: 'Inspección física satisfactoria, listo para liberación' })
        .expect(201);
      expect(retryRelease.body.approvalType).toBe('LIBERACION_CUARENTENA');
    } else {
      expect(releaseReq.status).toBe(201);
      expect(releaseReq.body.approvalType).toBe('LIBERACION_CUARENTENA');
    }

    // 5. CRM PATCH oportunidad
    const opps = await request(app.getHttpServer())
      .get('/api/v1/crm/opportunities')
      .set('Authorization', `Bearer ${mchToken}`)
      .expect(200);
    if (opps.body.length > 0) {
      const oppId = opps.body[0].id as string;
      const updatedOpp = await request(app.getHttpServer())
        .patch(`/api/v1/crm/opportunities/${oppId}`)
        .set('Authorization', `Bearer ${mchToken}`)
        .send({ probabilityPct: 80 })
        .expect(200);
      expect(updatedOpp.body.probabilityPct).toBe(80);

      await request(app.getHttpServer())
        .patch(`/api/v1/crm/opportunities/${oppId}`)
        .set('Authorization', `Bearer ${uioToken}`)
        .send({ probabilityPct: 10 })
        .expect(403);
    }

    // 6. Documents GET listado paginado
    const docsRes = await request(app.getHttpServer())
      .get('/api/v1/documents?site_id=SEDE-MCH')
      .set('Authorization', `Bearer ${mchToken}`)
      .expect(200);
    expect(Array.isArray(docsRes.body.items)).toBe(true);

    // 7. Push Token Expo POST / DELETE
    const demoPushToken = `ExponentPushToken[test-${randomUUID().slice(0, 12)}]`;
    const pushCreated = await request(app.getHttpServer())
      .post('/api/v1/users/me/push-token')
      .set('Authorization', `Bearer ${bodegaToken}`)
      .send({ token: demoPushToken, platform: 'android' })
      .expect(201);
    expect(pushCreated.body.expoPushToken).toBe(demoPushToken);

    const pushDeleted = await request(app.getHttpServer())
      .delete('/api/v1/users/me/push-token')
      .set('Authorization', `Bearer ${bodegaToken}`)
      .send({ token: demoPushToken })
      .expect(200);
    expect(pushDeleted.body.removed).toBe(true);
  });

  it('H-07 Trace ID antes de Guards + Fixtures QA-01 (QR-MCH-WEB-001) y H-06 ciclo completo (QR-MCH-QUAR-001)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/chaos/reset-demo')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    // 1. H-07: rechazos 403 desde Guards SIN header X-Trace-Id deben devolver y auditar UUID real (nunca "unknown")
    const guardDenials = [
      request(app.getHttpServer())
        .get('/api/v1/dashboard/kpis?site_id=SEDE-MCH')
        .set('Authorization', `Bearer ${uioToken}`),
      request(app.getHttpServer())
        .get('/api/v1/ai-tools/kpis?site_id=SEDE-MCH')
        .set('Authorization', `Bearer ${uioToken}`),
      request(app.getHttpServer())
        .post('/api/v1/erp/products')
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ sku: 'NO-DEBE-CREARSE', name: 'Bloqueado Auditor', category: 'OTRO', unit: 'KG', unitCostUsd: 1, unitPriceUsd: 2 }),
    ];

    for (const reqPromise of guardDenials) {
      const res = await reqPromise.expect(403);
      const headerTraceId = res.headers['x-trace-id'] as string | undefined;
      expect(headerTraceId).toBeDefined();
      expect(headerTraceId).not.toBe('unknown');
      expect(res.body.trace_id).toBe(headerTraceId);

      // AllExceptionsFilter persiste audit_logs de forma asíncrona no bloqueante
      let auditEntry = null;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        auditEntry = await prisma.auditLog.findFirst({
          where: { action: 'ACCESS_DENIED', traceId: headerTraceId },
        });
        if (auditEntry) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      expect(auditEntry).not.toBeNull();
    }

    // 2. H-07: propagación exacta de X-Trace-Id enviado por el cliente
    const customTrace = `qa-h07-${randomUUID()}`;
    const propRes = await request(app.getHttpServer())
      .get('/api/v1/dashboard/kpis?site_id=SEDE-MCH')
      .set('Authorization', `Bearer ${uioToken}`)
      .set('X-Trace-Id', customTrace)
      .expect(403);
    expect(propRes.headers['x-trace-id']).toBe(customTrace);
    expect(propRes.body.trace_id).toBe(customTrace);

    // 3. QA-01: fixture independiente QR-MCH-WEB-001 en BOD-MCH-B permite venta sin tocar QR-DEMO-CONC-001
    const webSale = await request(app.getHttpServer())
      .post('/api/v1/erp/sales')
      .set('Authorization', `Bearer ${mchToken}`)
      .set('Idempotency-Key', `int-qa01-${randomUUID()}`)
      .send({
        siteId: 'SEDE-MCH',
        customerId: 'CLI-B2B-001',
        items: [{ warehouseId: 'BOD-MCH-B', batchId: 'QR-MCH-WEB-001', qty: 1 }],
      })
      .expect(201);
    expect(webSale.body.siteId).toBe('SEDE-MCH');

    // 4. H-06 (REQ-QA-06): ciclo completo sobre QR-MCH-QUAR-001 (request-release -> SoD 403 -> GG aprueba -> DISPONIBLE)
    const quarRelease = await request(app.getHttpServer())
      .post('/api/v1/erp/batches/QR-MCH-QUAR-001/request-release')
      .set('Authorization', `Bearer ${mchToken}`)
      .send({ reason: 'Verificación E2E de liberación con SoD sobre fixture independiente' })
      .expect(201);
    const approvalCode = quarRelease.body.approvalCode as string;

    // Autoaprobación por el mismo GERENTE_SEDE que solicitó -> 403 SoD
    await request(app.getHttpServer())
      .post(`/api/v1/approvals/${approvalCode}/decide`)
      .set('Authorization', `Bearer ${mchToken}`)
      .send({ decision: 'APROBADA' })
      .expect(403);

    // Aprobación por GERENTE_GENERAL -> 201 y lote pasa a DISPONIBLE
    await request(app.getHttpServer())
      .post(`/api/v1/approvals/${approvalCode}/decide`)
      .set('Authorization', `Bearer ${ggToken}`)
      .send({ decision: 'APROBADA', decisionNote: 'Liberación aprobada tras inspección calidad' })
      .expect(201);

    const releasedBatch = await prisma.batch.findUniqueOrThrow({ where: { qrCode: 'QR-MCH-QUAR-001' } });
    expect(releasedBatch.status).toBe('DISPONIBLE');
  });
});
