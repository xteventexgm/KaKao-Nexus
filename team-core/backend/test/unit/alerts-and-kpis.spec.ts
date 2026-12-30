import { ForbiddenException } from '@nestjs/common';
import { AlertStatus, ApprovalType, Role } from '@prisma/client';
import { AlertsService } from '../../src/modules/alerts/alerts.service';
import { DashboardService } from '../../src/modules/iot-bridge/dashboard.service';
import { PrismaService } from '../../src/infra/prisma/prisma.service';
import { AuditService } from '../../src/modules/audit/audit.service';
import { RealtimeGateway } from '../../src/modules/iot-bridge/realtime.gateway';
import { RedisService } from '../../src/infra/redis/redis.service';

describe('AlertsService & DashboardService (H-01..H-03)', () => {
  it('AlertsService reconoce alerta, audita y emite WS alert.acknowledged', async () => {
    const existing = {
      id: 'alert-1',
      siteId: 'SEDE-MCH',
      status: AlertStatus.ACTIVA,
    };
    const prisma = {
      iotAlert: {
        findUnique: jest.fn().mockResolvedValue(existing),
        update: jest.fn().mockResolvedValue({ ...existing, status: AlertStatus.RECONOCIDA, acknowledgedBy: 'op-1' }),
      },
    } as unknown as PrismaService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const ws = { emitEvent: jest.fn() } as unknown as RealtimeGateway;

    const service = new AlertsService(prisma, audit, ws);
    const updated = await service.acknowledge('alert-1', {
      sub: 'op-1',
      email: 'bodega.mch@aureakakao.ec',
      fullName: 'Mateo Vera',
      role: Role.OPERADOR_BODEGA,
      siteId: 'SEDE-MCH',
      authSource: 'local',
    });

    expect(updated.status).toBe(AlertStatus.RECONOCIDA);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'ALERT_ACKNOWLEDGED' }));
    expect(ws.emitEvent).toHaveBeenCalledWith(expect.objectContaining({ event: 'alert.acknowledged', alert_id: 'alert-1' }));
  });

  it('AlertsService bloquea reconocimiento cross-sede con 403', async () => {
    const prisma = {
      iotAlert: { findUnique: jest.fn().mockResolvedValue({ id: 'a-1', siteId: 'SEDE-MCH', status: AlertStatus.ACTIVA }) },
    } as unknown as PrismaService;
    const service = new AlertsService(
      prisma,
      { record: jest.fn() } as unknown as AuditService,
      { emitEvent: jest.fn() } as unknown as RealtimeGateway,
    );

    await expect(
      service.acknowledge('a-1', {
        sub: 'u-uio',
        email: 'gerente.uio@aureakakao.ec',
        fullName: 'Sofía',
        role: Role.GERENTE_SEDE,
        siteId: 'SEDE-UIO',
        authSource: 'local',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('DashboardService no devuelve 98.8 ni 100 falsos cuando no hay datos (H-01, H-02, H-03)', async () => {
    const prisma = {
      salesOrder: { aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 0, totalCost: 0 }, _count: 0 }) },
      inventoryStock: {
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _sum: { qtyOnHand: 0 } }),
      },
      stockMovement: { aggregate: jest.fn().mockResolvedValue({ _sum: { qtyDelta: 0 } }) },
      reception: { findMany: jest.fn().mockResolvedValue([]) },
      approvalRequest: { findMany: jest.fn().mockResolvedValue([]) },
      opportunity: { count: jest.fn().mockResolvedValue(0) },
      biometricAccessLog: { count: jest.fn().mockResolvedValue(0) },
      $queryRaw: jest.fn().mockRejectedValue(new Error('relation does not exist')),
    } as unknown as PrismaService;

    const redis = {
      client: { status: 'ready', get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue('OK') },
    } as unknown as RedisService;

    const service = new DashboardService(prisma, redis);
    const res = (await service.getKpis({
      sub: 'gg',
      email: 'gerencia@aureakakao.ec',
      fullName: 'Valeria',
      role: Role.GERENTE_GENERAL,
      siteId: null,
      authSource: 'local',
    })) as { kpis: Array<{ code: string; value: number; hasData: boolean; status: string }> };

    const byCode = new Map(res.kpis.map((k) => [k.code, k]));
    for (const code of ['KPI-01', 'KPI-03', 'KPI-05', 'KPI-08', 'KPI-09', 'KPI-10']) {
      const kpi = byCode.get(code)!;
      expect(kpi.hasData).toBe(false);
      expect(kpi.value).toBe(0);
      expect(kpi.status).toBe('AMBAR');
    }
    expect((byCode.get('KPI-01') as { note?: string }).note).toBeDefined();
    expect(prisma.approvalRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          approvalType: ApprovalType.ORDEN_COMPRA,
        }),
      }),
    );
  });

  it('DashboardService calcula KPI-03 (H-01) y KPI-08 (H-03) de forma determinista con fixture conocido', async () => {
    // Stock = 95 kg * $10 = $950 inventario; merma acumulada = -5 kg -> exactitud = 1 - 5/(95+5) = 95.00% (AMBAR)
    // Costo ventas = $1900; valor inventario = $950 -> rotación = 1900/950 = 2.00x (AMBAR)
    const prisma = {
      salesOrder: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { totalAmount: 3800, totalCost: 1900 },
          _count: 4,
        }),
      },
      inventoryStock: {
        findMany: jest.fn().mockResolvedValue([
          { qtyOnHand: 95, batch: { product: { unitCostUsd: 10 } } },
        ]),
        aggregate: jest.fn().mockResolvedValue({ _sum: { qtyOnHand: 0 } }),
      },
      stockMovement: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { qtyDelta: -5 } }),
      },
      reception: { findMany: jest.fn().mockResolvedValue([{ isComplete: true, isOnTime: true }]) },
      approvalRequest: { findMany: jest.fn().mockResolvedValue([]) },
      opportunity: { count: jest.fn().mockResolvedValue(0) },
      biometricAccessLog: { count: jest.fn().mockResolvedValue(0) },
      $queryRaw: jest.fn().mockResolvedValue([{ total: BigInt(10), in_range: BigInt(10) }]),
    } as unknown as PrismaService;

    const redis = {
      client: { status: 'ready', get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue('OK') },
    } as unknown as RedisService;

    const service = new DashboardService(prisma, redis);
    const res = (await service.getKpis({
      sub: 'gg',
      email: 'gerencia@aureakakao.ec',
      fullName: 'Valeria',
      role: Role.GERENTE_GENERAL,
      siteId: null,
      authSource: 'local',
    })) as {
      kpis: Array<{ code: string; value: number; hasData: boolean; denominator: number; status: string }>;
    };

    const byCode = new Map(res.kpis.map((k) => [k.code, k]));

    const kpi03 = byCode.get('KPI-03')!;
    expect(kpi03.hasData).toBe(true);
    expect(kpi03.denominator).toBe(100);
    expect(kpi03.value).toBe(95);
    expect(kpi03.status).toBe('AMBAR');

    const kpi08 = byCode.get('KPI-08')!;
    expect(kpi08.hasData).toBe(true);
    expect(kpi08.denominator).toBe(950);
    expect(kpi08.value).toBe(2);
    expect(kpi08.status).toBe('AMBAR');

    const kpi05 = byCode.get('KPI-05')!;
    expect(kpi05.hasData).toBe(true);
    expect(kpi05.value).toBe(100);
    expect(kpi05.status).toBe('VERDE');

    const kpi09 = byCode.get('KPI-09')!;
    expect(kpi09.hasData).toBe(true);
    expect(kpi09.denominator).toBe(10);
    expect(kpi09.value).toBe(100);
    expect(kpi09.status).toBe('VERDE');
  });
});
