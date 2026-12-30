import { randomUUID } from 'crypto';
import { ArgumentsHost, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PurchaseOrderStatus, Role } from '@prisma/client';
import { Response } from 'express';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { traceIdMiddleware, TracedRequest } from '../../src/common/middleware/trace-id.middleware';
import { IdempotencyService } from '../../src/common/services/idempotency.service';
import { EnvService } from '../../src/config/env.service';
import { PrismaService } from '../../src/infra/prisma/prisma.service';
import { RedisService } from '../../src/infra/redis/redis.service';
import { ApprovalsService } from '../../src/modules/approvals/approvals.service';
import { AuditService } from '../../src/modules/audit/audit.service';
import { IotBridgeService } from '../../src/modules/iot-bridge/iot-bridge.service';
import { RealtimeGateway } from '../../src/modules/iot-bridge/realtime.gateway';
import { ScmService } from '../../src/modules/scm/scm.service';

describe('QA Fixes — H-07 Trace ID, Obs. #4 IoT Dedup, H-05 SCM Document Policy', () => {
  it('traceIdMiddleware genera UUID único y propaga X-Trace-Id entrante (H-07)', () => {
    const headers: Record<string, string> = {};
    const req = { headers: {} } as unknown as TracedRequest;
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k.toLowerCase()] = v;
      },
    } as unknown as Response;
    const next = jest.fn();

    traceIdMiddleware(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(req.traceId).toBeDefined();
    expect(req.traceId).not.toBe('unknown');
    expect(headers['x-trace-id']).toBe(req.traceId);

    const req2 = { headers: { 'x-trace-id': 'qa-custom-trace-123' } } as unknown as TracedRequest;
    const headers2: Record<string, string> = {};
    const res2 = {
      setHeader: (k: string, v: string) => {
        headers2[k.toLowerCase()] = v;
      },
    } as unknown as Response;

    traceIdMiddleware(req2, res2, jest.fn());
    expect(req2.traceId).toBe('qa-custom-trace-123');
    expect(headers2['x-trace-id']).toBe('qa-custom-trace-123');
  });

  it('AllExceptionsFilter nunca guarda traceId="unknown" y correlaciona header, body y audit_logs (H-07)', () => {
    const record = jest.fn().mockResolvedValue(undefined);
    const audit = { record } as unknown as AuditService;
    const filter = new AllExceptionsFilter(audit);

    const setHeader = jest.fn();
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const req = {
      headers: {},
      method: 'GET',
      originalUrl: '/api/v1/dashboard/kpis?site_id=SEDE-MCH',
      ip: '127.0.0.1',
      user: { sub: 'u-uio', role: Role.GERENTE_SEDE, siteId: 'SEDE-UIO' },
    };
    const res = { headersSent: false, setHeader, status };
    const host = {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as unknown as ArgumentsHost;

    filter.catch(new ForbiddenException('Acceso cross-sede denegado'), host);

    expect(status).toHaveBeenCalledWith(403);
    expect(setHeader).toHaveBeenCalledWith('X-Trace-Id', expect.any(String));
    const headerTraceId = setHeader.mock.calls[0][1] as string;
    expect(headerTraceId).not.toBe('unknown');

    const body = json.mock.calls[0][0] as { trace_id: string };
    expect(body.trace_id).toBe(headerTraceId);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ACCESS_DENIED',
        traceId: headerTraceId,
      }),
    );
  });

  it('IotBridgeService.handleQuarantine deduplica message_id repetido vía Redis (Obs. #4 QA)', async () => {
    const setMock = jest.fn().mockResolvedValueOnce('OK').mockResolvedValueOnce(null);
    const redis = {
      client: { status: 'ready', set: setMock },
    } as unknown as RedisService;

    const tx = {
      inventoryStock: { findMany: jest.fn().mockResolvedValue([]) },
      batch: { updateMany: jest.fn() },
      iotAlert: { create: jest.fn().mockResolvedValue({ id: 'alert-1', title: 'Alert', message: 'Msg' }) },
      reorderSuggestion: { create: jest.fn() },
      outboxEvent: { create: jest.fn() },
    };
    const prisma = {
      warehouse: { findUnique: jest.fn().mockResolvedValue({ id: 'BOD-MCH-A', siteId: 'SEDE-MCH' }) },
      $transaction: jest.fn().mockImplementation(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const ws = { emitEvent: jest.fn() } as unknown as RealtimeGateway;

    const service = new IotBridgeService(
      prisma,
      audit,
      {} as unknown as ApprovalsService,
      ws,
      redis,
    );

    const payload = {
      message_id: randomUUID(),
      rule_code: 'R-CLIM-01',
      device_id: 'env-01',
      site_id: 'SEDE-MCH' as const,
      warehouse_id: 'BOD-MCH-A',
      temperature_c: 29.5,
      humidity_pct: 75,
      reason: 'Excursión térmica duplicada test',
      timestamp: new Date().toISOString(),
    };

    const first = (await service.handleQuarantine(payload, 'trace-1')) as { alertId?: string };
    const second = (await service.handleQuarantine(payload, 'trace-2')) as {
      deduplicated?: boolean;
      quarantinedBatches: number;
    };

    expect(first.alertId).toBe('alert-1');
    expect(second.deduplicated).toBe(true);
    expect(second.quarantinedBatches).toBe(0);
    expect(tx.iotAlert.create).toHaveBeenCalledTimes(1);
    expect(ws.emitEvent).toHaveBeenCalledTimes(1);
  });

  it('ScmService.createReception respeta REQUIRE_RECEPTION_DOCUMENT=false y true (H-05)', async () => {
    const po = {
      id: 'po-1',
      poNumber: 'OC-2027-0099',
      siteId: 'SEDE-MCH',
      status: PurchaseOrderStatus.APROBADA,
      expectedDate: null,
      supplier: { name: 'Proveedor Demo' },
      items: [{ id: 'poi-1', productId: 'prod-1', qtyOrdered: 10, qtyReceived: 0 }],
    };

    const tx = {
      purchaseItem: {
        update: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([{ qtyOrdered: 10, qtyReceived: 10 }]),
      },
      batch: { create: jest.fn().mockResolvedValue({ id: 'batch-new' }) },
      inventoryStock: { upsert: jest.fn().mockResolvedValue({ qtyOnHand: 10 }) },
      stockMovement: { create: jest.fn().mockResolvedValue({}) },
      reception: { create: jest.fn().mockResolvedValue({ id: 'rec-1', isComplete: true, isOnTime: true }) },
      purchaseOrder: { update: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    const prisma = {
      purchaseOrder: { findFirst: jest.fn().mockResolvedValue(po) },
      document: { findUnique: jest.fn() },
      $transaction: jest.fn().mockImplementation(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;

    const actor = {
      sub: 'op-1',
      email: 'bodega.mch@aureakakao.ec',
      fullName: 'Mateo',
      role: Role.OPERADOR_BODEGA,
      siteId: 'SEDE-MCH',
      authSource: 'local' as const,
    };

    const dto = {
      purchaseOrderId: 'po-1',
      items: [{ purchaseItemId: 'poi-1', warehouseId: 'BOD-MCH-A', qtyReceived: 10 }],
    };

    // Flag true -> bloquea sin documentId (400)
    const strictService = new ScmService(
      prisma,
      {} as unknown as IdempotencyService,
      { requireReceptionDocument: true } as unknown as EnvService,
    );
    await expect(strictService.createReception(dto, actor, '127.0.0.1', 'trace-strict')).rejects.toThrow(
      BadRequestException,
    );

    // Flag false -> permite y audita hasEvidenceDocument: false
    const flexibleService = new ScmService(
      prisma,
      {} as unknown as IdempotencyService,
      { requireReceptionDocument: false } as unknown as EnvService,
    );
    await flexibleService.createReception(dto, actor, '127.0.0.1', 'trace-flex');
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          afterJson: expect.objectContaining({ hasEvidenceDocument: false }),
        }),
      }),
    );
  });
});
