import { ForbiddenException, Injectable } from '@nestjs/common';
import { ApprovalType, BatchStatus, BiometricEventType, PurchaseOrderStatus, StockMovementType } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';

export interface KpiCard {
  code: string;
  name: string;
  value: number;
  target: number;
  unit: string;
  status: 'VERDE' | 'AMBAR' | 'ROJO';
  origin: string;
  hasData: boolean;
  denominator: number;
  note?: string;
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private resolveScope(user: AuthUser, requestedSiteId?: string): string | null {
    if (!GLOBAL_SCOPE_ROLES.has(user.role)) {
      if (requestedSiteId && requestedSiteId !== user.siteId) {
        throw new ForbiddenException(`Acceso cross-sede denegado a ${requestedSiteId}`);
      }
      return user.siteId;
    }
    return requestedSiteId ?? null;
  }

  async getKpis(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveScope(user, requestedSiteId);
    const cacheKey = `kpi:dashboard:${scope ?? 'GLOBAL'}`;

    try {
      if (this.redis.client.status === 'wait') {
        await this.redis.client.connect();
      }
      const cached = await this.redis.client.get(cacheKey);
      if (cached) {
        return { ...(JSON.parse(cached) as Record<string, unknown>), cached: true };
      }
    } catch {
      // Redis fallback silencioso
    }

    const siteFilter = scope ? { siteId: scope } : {};
    const stockSiteFilter = scope ? { warehouse: { siteId: scope } } : {};

    const [
      salesAgg,
      stocksWithCost,
      quarantinedStocks,
      shrinkageAgg,
      receptionsAll,
      decidedApprovals,
      oppsWon,
      oppsClosed,
      bioMatch,
      bioTotal,
    ] = await Promise.all([
      this.prisma.salesOrder.aggregate({
        where: { ...siteFilter, status: { notIn: ['ANULADA', 'COMPENSADA'] } },
        _sum: { totalAmount: true, totalCost: true },
        _count: true,
      }),
      this.prisma.inventoryStock.findMany({
        where: stockSiteFilter,
        select: {
          qtyOnHand: true,
          batch: { select: { product: { select: { unitCostUsd: true } } } },
        },
      }),
      this.prisma.inventoryStock.aggregate({
        where: { ...stockSiteFilter, batch: { status: BatchStatus.CUARENTENA_CALIDAD } },
        _sum: { qtyOnHand: true },
      }),
      this.prisma.stockMovement.aggregate({
        where: {
          ...stockSiteFilter,
          movementType: StockMovementType.AJUSTE_MERMA,
          qtyDelta: { lt: 0 },
        },
        _sum: { qtyDelta: true },
      }),
      this.prisma.reception.findMany({
        where: scope ? { purchaseOrder: { siteId: scope } } : {},
        select: { isComplete: true, isOnTime: true },
      }),
      this.prisma.approvalRequest.findMany({
        where: { ...siteFilter, approvalType: ApprovalType.ORDEN_COMPRA, decidedAt: { not: null } },
        select: { createdAt: true, decidedAt: true },
      }),
      this.prisma.opportunity.count({
        where: {
          stage: 'GANADA',
          ...(scope ? { customer: { siteId: scope } } : {}),
        },
      }),
      this.prisma.opportunity.count({
        where: {
          stage: { in: ['GANADA', 'PERDIDA'] },
          ...(scope ? { customer: { siteId: scope } } : {}),
        },
      }),
      this.prisma.biometricAccessLog.count({
        where: {
          eventType: BiometricEventType.FINGERPRINT_MATCH,
          ...(scope ? { warehouse: { siteId: scope } } : {}),
        },
      }),
      this.prisma.biometricAccessLog.count({
        where: scope ? { warehouse: { siteId: scope } } : {},
      }),
    ]);

    const revenue = Number(salesAgg._sum.totalAmount ?? 0);
    const cost = Number(salesAgg._sum.totalCost ?? 0);
    const hasSales = salesAgg._count > 0 && revenue > 0;
    const marginPct = hasSales ? Number((((revenue - cost) / revenue) * 100).toFixed(2)) : 0;

    const totalStockQty = stocksWithCost.reduce((acc, s) => acc + Number(s.qtyOnHand), 0);
    const inventoryValueUsd = stocksWithCost.reduce(
      (acc, s) => acc + Number(s.qtyOnHand) * Number(s.batch.product.unitCostUsd),
      0,
    );
    const absShrinkageQty = Math.abs(Number(shrinkageAgg._sum.qtyDelta ?? 0));
    const quarantinedQty = Number(quarantinedStocks._sum.qtyOnHand ?? 0);

    // H-01: KPI-03 Exactitud calculada desde mermas reales sobre base total (stock + merma acumulada)
    const accuracyBase = totalStockQty + absShrinkageQty;
    const hasInventoryAccuracyData = accuracyBase > 0;
    const inventoryAccuracyPct = hasInventoryAccuracyData
      ? Number(((1 - absShrinkageQty / accuracyBase) * 100).toFixed(2))
      : 0;

    const hasStockData = totalStockQty > 0;
    const shrinkagePct = hasStockData
      ? Number(((quarantinedQty / totalStockQty) * 100).toFixed(2))
      : 0;

    // H-02: KPI-05 OTIF no reporta 100% falso si no hay recepciones registradas
    const hasReceptionsData = receptionsAll.length > 0;
    const otifPct = hasReceptionsData
      ? Number(
          (
            (receptionsAll.filter((r) => r.isComplete && r.isOnTime).length /
              receptionsAll.length) *
            100
          ).toFixed(2),
        )
      : 0;

    const hasApprovalData = decidedApprovals.length > 0;
    const avgApprovalHours = hasApprovalData
      ? Number(
          (
            decidedApprovals.reduce(
              (acc, a) => acc + (a.decidedAt!.getTime() - a.createdAt.getTime()) / 3_600_000,
              0,
            ) / decidedApprovals.length
          ).toFixed(2),
        )
      : 0;

    const hasCrmData = oppsClosed > 0;
    const crmConversionPct = hasCrmData ? Number(((oppsWon / oppsClosed) * 100).toFixed(2)) : 0;

    // H-03: KPI-08 Rotación monetaria = costo de ventas / valor monetario del inventario
    const hasTurnoverData = inventoryValueUsd > 0;
    const inventoryTurnover = hasTurnoverData
      ? Number((cost / inventoryValueUsd).toFixed(2))
      : 0;

    // H-02: KPI-09 Integridad climática (IoT) distingue sin datos de 100%
    let climateSamples = 0;
    let climateIntegrityPct = 0;
    let climateNote: string | undefined = 'Sin lecturas en iot.telemetry_climate';
    try {
      const rows = scope
        ? await this.prisma.$queryRaw<Array<{ total: bigint; in_range: bigint }>>`
            SELECT
              COUNT(*)::bigint AS total,
              COUNT(*) FILTER (WHERE temperature_c BETWEEN 16 AND 22 AND humidity_pct BETWEEN 50 AND 65)::bigint AS in_range
            FROM iot.telemetry_climate
            WHERE site_id = ${scope}
          `
        : await this.prisma.$queryRaw<Array<{ total: bigint; in_range: bigint }>>`
            SELECT
              COUNT(*)::bigint AS total,
              COUNT(*) FILTER (WHERE temperature_c BETWEEN 16 AND 22 AND humidity_pct BETWEEN 50 AND 65)::bigint AS in_range
            FROM iot.telemetry_climate
          `;
      climateSamples = Number(rows[0]?.total ?? 0);
      const inRange = Number(rows[0]?.in_range ?? 0);
      if (climateSamples > 0) {
        climateIntegrityPct = Number(((inRange / climateSamples) * 100).toFixed(2));
        climateNote = undefined;
      }
    } catch {
      climateSamples = 0;
      climateIntegrityPct = 0;
      climateNote = 'Tabla iot.telemetry_climate aún no creada';
    }

    // H-02: KPI-10 Cumplimiento biométrico distingue sin eventos de 100%
    const hasBioData = bioTotal > 0;
    const biometricCompliancePct = hasBioData
      ? Number(((bioMatch / bioTotal) * 100).toFixed(2))
      : 0;

    const kpis: KpiCard[] = [
      {
        code: 'KPI-01',
        name: 'Ingresos por Sede',
        value: revenue,
        target: 85000,
        unit: 'USD',
        status: salesAgg._count === 0 ? 'AMBAR' : revenue >= 85000 ? 'VERDE' : revenue >= 50000 ? 'AMBAR' : 'ROJO',
        origin: 'ERP',
        hasData: salesAgg._count > 0,
        denominator: salesAgg._count,
        ...(salesAgg._count === 0 ? { note: 'Sin ventas facturadas/confirmadas' } : {}),
      },
      {
        code: 'KPI-02',
        name: 'Margen Bruto Promedio',
        value: marginPct,
        target: 38,
        unit: '%',
        status: !hasSales ? 'AMBAR' : marginPct >= 38 ? 'VERDE' : marginPct >= 30 ? 'AMBAR' : 'ROJO',
        origin: 'ERP',
        hasData: hasSales,
        denominator: revenue,
        ...(hasSales ? {} : { note: 'Sin ventas facturadas/confirmadas' }),
      },
      {
        code: 'KPI-03',
        name: 'Exactitud de Inventario',
        value: inventoryAccuracyPct,
        target: 98,
        unit: '%',
        status: !hasInventoryAccuracyData
          ? 'AMBAR'
          : inventoryAccuracyPct >= 98
            ? 'VERDE'
            : inventoryAccuracyPct >= 95
              ? 'AMBAR'
              : 'ROJO',
        origin: 'ERP (Stock vs Mermas)',
        hasData: hasInventoryAccuracyData,
        denominator: Number(accuracyBase.toFixed(3)),
        ...(hasInventoryAccuracyData ? {} : { note: 'Sin inventario registrado' }),
      },
      {
        code: 'KPI-04',
        name: 'Tasa de Merma / Cuarentena',
        value: shrinkagePct,
        target: 2.5,
        unit: '%',
        status: !hasStockData ? 'AMBAR' : shrinkagePct <= 2.5 ? 'VERDE' : shrinkagePct <= 5 ? 'AMBAR' : 'ROJO',
        origin: 'ERP + Clima IoT',
        hasData: hasStockData,
        denominator: Number(totalStockQty.toFixed(3)),
        ...(hasStockData ? {} : { note: 'Sin stock disponible' }),
      },
      {
        code: 'KPI-05',
        name: 'Cumplimiento Proveedores (OTIF)',
        value: otifPct,
        target: 92,
        unit: '%',
        status: !hasReceptionsData ? 'AMBAR' : otifPct >= 92 ? 'VERDE' : otifPct >= 80 ? 'AMBAR' : 'ROJO',
        origin: 'SCM',
        hasData: hasReceptionsData,
        denominator: receptionsAll.length,
        ...(hasReceptionsData ? {} : { note: 'Sin recepciones SCM registradas' }),
      },
      {
        code: 'KPI-06',
        name: 'Tiempo Ciclo Aprobación OC',
        value: avgApprovalHours,
        target: 4,
        unit: 'h',
        status: !hasApprovalData ? 'AMBAR' : avgApprovalHours <= 4 ? 'VERDE' : avgApprovalHours <= 8 ? 'AMBAR' : 'ROJO',
        origin: 'Workflow',
        hasData: hasApprovalData,
        denominator: decidedApprovals.length,
        ...(hasApprovalData ? {} : { note: 'Sin aprobaciones decididas aún' }),
      },
      {
        code: 'KPI-07',
        name: 'Conversión Pipeline CRM',
        value: crmConversionPct,
        target: 28,
        unit: '%',
        status: !hasCrmData ? 'AMBAR' : crmConversionPct >= 28 ? 'VERDE' : crmConversionPct >= 18 ? 'AMBAR' : 'ROJO',
        origin: 'CRM',
        hasData: hasCrmData,
        denominator: oppsClosed,
        ...(hasCrmData ? {} : { note: 'Sin oportunidades cerradas aún' }),
      },
      {
        code: 'KPI-08',
        name: 'Rotación de Activos / Inventario',
        value: inventoryTurnover,
        target: 4.0,
        unit: 'x',
        status: !hasTurnoverData ? 'AMBAR' : inventoryTurnover >= 4 ? 'VERDE' : inventoryTurnover >= 2 ? 'AMBAR' : 'ROJO',
        origin: 'ERP (Costo Ventas / Valor Inv.)',
        hasData: hasTurnoverData,
        denominator: Number(inventoryValueUsd.toFixed(2)),
        ...(hasTurnoverData ? {} : { note: 'Sin valor de inventario registrado' }),
      },
      {
        code: 'KPI-09',
        name: 'Integridad Climática (IoT)',
        value: climateIntegrityPct,
        target: 98.5,
        unit: '%',
        status: climateSamples === 0 ? 'AMBAR' : climateIntegrityPct >= 98.5 ? 'VERDE' : climateIntegrityPct >= 95 ? 'AMBAR' : 'ROJO',
        origin: 'IoT TimescaleDB',
        hasData: climateSamples > 0,
        denominator: climateSamples,
        ...(climateNote ? { note: climateNote } : {}),
      },
      {
        code: 'KPI-10',
        name: 'Cumplimiento Biométrico (IoT)',
        value: biometricCompliancePct,
        target: 95,
        unit: '%',
        status: !hasBioData ? 'AMBAR' : biometricCompliancePct >= 95 ? 'VERDE' : biometricCompliancePct >= 85 ? 'AMBAR' : 'ROJO',
        origin: 'IoT bio-01',
        hasData: hasBioData,
        denominator: bioTotal,
        ...(hasBioData ? {} : { note: 'Sin eventos biométricos registrados' }),
      },
    ];

    const response = {
      scope: scope ?? 'GLOBAL',
      generated_at: new Date().toISOString(),
      kpis,
      cached: false,
    };

    try {
      await this.redis.client.set(cacheKey, JSON.stringify(response), 'EX', 15);
    } catch {
      // ignore cache write failure
    }

    return response;
  }

  async getSalesDrilldown(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveScope(user, requestedSiteId);
    const items = await this.prisma.salesItem.findMany({
      where: scope ? { salesOrder: { siteId: scope } } : {},
      include: {
        salesOrder: { select: { siteId: true, status: true } },
        product: { select: { category: true, sku: true, name: true } },
        batch: { select: { qrCode: true } },
      },
    });

    const bySite = new Map<string, { revenue: number; categories: Map<string, { revenue: number; batches: Map<string, number> }> }>();
    for (const item of items) {
      if (item.salesOrder.status === 'ANULADA' || item.salesOrder.status === 'COMPENSADA') continue;
      const s = bySite.get(item.salesOrder.siteId) ?? { revenue: 0, categories: new Map() };
      const val = Number(item.subtotal);
      s.revenue += val;
      const c = s.categories.get(item.product.category) ?? { revenue: 0, batches: new Map() };
      c.revenue += val;
      c.batches.set(item.batch.qrCode, (c.batches.get(item.batch.qrCode) ?? 0) + val);
      s.categories.set(item.product.category, c);
      bySite.set(item.salesOrder.siteId, s);
    }

    return {
      drilldown: 'sales (sede -> categoria -> lote)',
      scope: scope ?? 'GLOBAL',
      data: Array.from(bySite.entries()).map(([siteId, s]) => ({
        siteId,
        revenueUsd: Number(s.revenue.toFixed(2)),
        categories: Array.from(s.categories.entries()).map(([category, c]) => ({
          category,
          revenueUsd: Number(c.revenue.toFixed(2)),
          batches: Array.from(c.batches.entries()).map(([qrCode, revenueUsd]) => ({
            qrCode,
            revenueUsd: Number(revenueUsd.toFixed(2)),
          })),
        })),
      })),
    };
  }

  async getShrinkageDrilldown(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveScope(user, requestedSiteId);
    const [quarantined, alerts] = await Promise.all([
      this.prisma.batch.findMany({
        where: {
          status: BatchStatus.CUARENTENA_CALIDAD,
          ...(scope ? { inventoryStocks: { some: { warehouse: { siteId: scope } } } } : {}),
        },
        include: {
          inventoryStocks: { include: { warehouse: { select: { id: true, siteId: true, name: true } } } },
        },
      }),
      this.prisma.iotAlert.findMany({
        where: { ...(scope ? { siteId: scope } : {}), ruleCode: { in: ['R-CLIM-01', 'R-OPS-04'] } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    return {
      drilldown: 'shrinkage (causa -> boveda -> excursion IoT)',
      scope: scope ?? 'GLOBAL',
      quarantinedBatches: quarantined,
      correlatedIotAlerts: alerts,
    };
  }

  async getProcurementDrilldown(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveScope(user, requestedSiteId);
    const pos = await this.prisma.purchaseOrder.findMany({
      where: scope ? { siteId: scope } : {},
      include: {
        supplier: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const grouped = new Map<PurchaseOrderStatus, { count: number; totalUsd: number; suppliers: Map<string, number> }>();
    for (const po of pos) {
      const entry = grouped.get(po.status) ?? { count: 0, totalUsd: 0, suppliers: new Map() };
      entry.count += 1;
      entry.totalUsd += Number(po.totalAmount);
      entry.suppliers.set(
        po.supplier.name,
        (entry.suppliers.get(po.supplier.name) ?? 0) + Number(po.totalAmount),
      );
      grouped.set(po.status, entry);
    }

    return {
      drilldown: 'procurement (estado -> proveedor -> aprobador)',
      scope: scope ?? 'GLOBAL',
      data: Array.from(grouped.entries()).map(([status, g]) => ({
        status,
        count: g.count,
        totalUsd: Number(g.totalUsd.toFixed(2)),
        suppliers: Array.from(g.suppliers.entries()).map(([supplier, amountUsd]) => ({
          supplier,
          amountUsd: Number(amountUsd.toFixed(2)),
        })),
      })),
    };
  }
}
