import { timingSafeEqual } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AlertSeverity,
  BatchStatus,
  BiometricMode,
  OutboxStatus,
  Prisma,
  ReorderStatus,
  Role,
} from '@prisma/client';
import {
  InternalBiometricAccessRequestSchema,
  InternalBiometricSignRequestSchema,
  InternalOperationalAlertRequestSchema,
  InternalQuarantineRequestSchema,
  RABBITMQ_EVENT_TYPES,
  WS_EVENT_NAMES,
} from '@kakao-nexus/contracts';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AuditService } from '../audit/audit.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import { RealtimeGateway } from './realtime.gateway';

const BIOMETRIC_SIGNER_ROLES: ReadonlySet<Role> = new Set([
  Role.GERENTE_GENERAL,
  Role.GERENTE_SEDE,
]);

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

@Injectable()
export class IotBridgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly approvalsService: ApprovalsService,
    private readonly realtimeGateway: RealtimeGateway,
    @Optional() private readonly redis?: RedisService,
  ) {}

  async handleQuarantine(rawPayload: unknown, traceId?: string) {
    const parsed = InternalQuarantineRequestSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const payload = parsed.data;

    // Deduplicación defensiva por message_id (Obs. #4 QA)
    if (this.redis) {
      const dedupKey = `iot:dedup:quarantine:${payload.message_id}`;
      try {
        if (this.redis.client.status === 'wait') {
          await this.redis.client.connect();
        }
        const acquired = await this.redis.client.set(dedupKey, '1', 'EX', 86400, 'NX');
        if (acquired === null) {
          return {
            deduplicated: true,
            messageId: payload.message_id,
            warehouseId: payload.warehouse_id,
            quarantinedBatches: 0,
            suggestionsCreated: 0,
          };
        }
      } catch {
        // Fallback seguro si Redis no está disponible temporalmente
      }
    }

    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: payload.warehouse_id },
    });
    if (!warehouse) {
      throw new NotFoundException(`Bóveda ${payload.warehouse_id} no encontrada`);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const stocks = await tx.inventoryStock.findMany({
        where: {
          warehouseId: payload.warehouse_id,
          qtyOnHand: { gt: 0 },
          batch: { status: BatchStatus.DISPONIBLE },
        },
        include: { batch: true },
      });

      const batchIds = stocks.map((s) => s.batchId);
      if (batchIds.length > 0) {
        await tx.batch.updateMany({
          where: { id: { in: batchIds } },
          data: {
            status: BatchStatus.CUARENTENA_CALIDAD,
            quarantineNote: `${payload.rule_code}: ${payload.reason}`,
            updatedAt: new Date(),
          },
        });
      }

      const alert = await tx.iotAlert.create({
        data: {
          siteId: payload.site_id,
          warehouseId: payload.warehouse_id,
          deviceId: payload.device_id,
          ruleCode: payload.rule_code,
          severity: AlertSeverity.CRITICA,
          title: `Cuarentena automática en ${payload.warehouse_id}`,
          message: payload.reason,
          payloadJson: payload as unknown as Prisma.InputJsonValue,
        },
      });

      const productIds = Array.from(new Set(stocks.map((s) => s.batch.productId)));
      let suggestionsCreated = 0;
      for (const productId of productIds) {
        await tx.reorderSuggestion.create({
          data: {
            siteId: payload.site_id,
            warehouseId: payload.warehouse_id,
            productId,
            suggestedQty: 100,
            reason: `Reposición automática por cuarentena IoT (${payload.rule_code})`,
            sourceRule: payload.rule_code,
            status: ReorderStatus.SUGERIDA,
          },
        });
        suggestionsCreated += 1;
      }

      await tx.outboxEvent.create({
        data: {
          eventType: RABBITMQ_EVENT_TYPES.IOT_QUARANTINE_TRIGGERED,
          aggregateType: 'warehouses',
          aggregateId: payload.warehouse_id,
          siteId: payload.site_id,
          payload: {
            alertId: alert.id,
            quarantinedBatches: batchIds.length,
            suggestionsCreated,
            ruleCode: payload.rule_code,
          } as Prisma.InputJsonValue,
          traceId: traceId ?? null,
          status: OutboxStatus.PENDING,
        },
      });

      return { alert, quarantinedBatchIds: batchIds, suggestionsCreated };
    });

    await this.auditService.record({
      actorId: payload.device_id,
      role: 'IOT_SERVICE',
      siteId: payload.site_id,
      action: 'IOT_QUARANTINE_TRIGGERED',
      entityType: 'warehouses',
      entityId: payload.warehouse_id,
      afterJson: {
        ruleCode: payload.rule_code,
        quarantinedCount: result.quarantinedBatchIds.length,
        suggestionsCreated: result.suggestionsCreated,
        alertId: result.alert.id,
      },
      traceId,
    });

    this.realtimeGateway.emitEvent({
      event: WS_EVENT_NAMES.ALERT_TRIGGERED,
      alert_id: result.alert.id,
      rule_code: payload.rule_code,
      site_id: payload.site_id,
      warehouse_id: payload.warehouse_id,
      device_id: payload.device_id,
      severity: 'CRITICA',
      title: result.alert.title,
      message: result.alert.message,
      timestamp: new Date().toISOString(),
    });

    return {
      status: 'quarantined',
      alertId: result.alert.id,
      quarantinedBatches: result.quarantinedBatchIds.length,
      suggestionsCreated: result.suggestionsCreated,
    };
  }

  async handleBiometricAccess(rawPayload: unknown, traceId?: string) {
    const parsed = InternalBiometricAccessRequestSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const payload = parsed.data;

    const existing = await this.prisma.biometricAccessLog.findUnique({
      where: { messageId: payload.message_id },
    });
    if (existing) {
      return { status: 'duplicate_ignored', logId: existing.id };
    }

    const rule = await this.prisma.iotAlertRule.findUnique({ where: { code: 'R-BIO-02' } });
    const params = (rule?.paramsJson as { maxDenied?: number } | null) ?? {};
    const maxDenied = typeof params.maxDenied === 'number' ? params.maxDenied : 3;

    const shouldBlock =
      payload.event_type === 'FINGERPRINT_DENIED' && payload.consecutive_failures >= maxDenied;

    const outcome = await this.prisma.$transaction(async (tx) => {
      const log = await tx.biometricAccessLog.create({
        data: {
          messageId: payload.message_id,
          deviceId: payload.device_id,
          warehouseId: payload.warehouse_id,
          eventType: payload.event_type,
          mode: BiometricMode.ACCESS,
          employeeCode: payload.employee_code || null,
          templateHash: payload.template_hash ?? null,
          confidence: payload.confidence,
          consecutiveFailures: payload.consecutive_failures,
          replayed: payload.replayed,
          occurredAt: new Date(payload.timestamp),
        },
      });

      let alertId: string | null = null;
      if (shouldBlock || payload.event_type === 'TAMPER') {
        await tx.warehouse.update({
          where: { id: payload.warehouse_id },
          data: {
            dispatchBlocked: true,
            blockedReason: `R-BIO-02: ${payload.event_type} (${payload.consecutive_failures} fallos consecutivos)`,
            blockedAt: new Date(),
          },
        });

        const alert = await tx.iotAlert.create({
          data: {
            siteId: payload.site_id,
            warehouseId: payload.warehouse_id,
            deviceId: payload.device_id,
            ruleCode: 'R-BIO-02',
            severity: AlertSeverity.CRITICA,
            title: `Alerta biométrica crítica en ${payload.warehouse_id}`,
            message: `Despachos bloqueados preventivamente tras ${payload.consecutive_failures} intentos fallidos`,
            payloadJson: payload as unknown as Prisma.InputJsonValue,
          },
        });
        alertId = alert.id;

        await tx.outboxEvent.create({
          data: {
            eventType: RABBITMQ_EVENT_TYPES.IOT_BIOMETRIC_ALERT,
            aggregateType: 'warehouses',
            aggregateId: payload.warehouse_id,
            siteId: payload.site_id,
            payload: { alertId, deviceId: payload.device_id, failures: payload.consecutive_failures } as Prisma.InputJsonValue,
            traceId: traceId ?? null,
            status: OutboxStatus.PENDING,
          },
        });
      }

      return { log, alertId };
    });

    await this.auditService.record({
      actorId: payload.employee_code || payload.device_id,
      role: 'IOT_BIOMETRIC',
      siteId: payload.site_id,
      action: shouldBlock ? 'BIOMETRIC_DISPATCH_BLOCKED' : `BIOMETRIC_${payload.event_type}`,
      entityType: 'biometric_access_logs',
      entityId: outcome.log.id,
      afterJson: {
        deviceId: payload.device_id,
        warehouseId: payload.warehouse_id,
        consecutiveFailures: payload.consecutive_failures,
        dispatchBlocked: shouldBlock,
        alertId: outcome.alertId,
      },
      traceId,
    });

    this.realtimeGateway.emitEvent({
      event: WS_EVENT_NAMES.BIOMETRIC_EVENT,
      site_id: payload.site_id,
      warehouse_id: payload.warehouse_id,
      device_id: payload.device_id,
      event_type: payload.event_type,
      mode: 'ACCESS',
      employee_code: payload.employee_code || undefined,
      consecutive_failures: payload.consecutive_failures,
      dispatch_blocked: shouldBlock,
      timestamp: new Date().toISOString(),
    });

    return {
      status: 'recorded',
      logId: outcome.log.id,
      dispatchBlocked: shouldBlock,
      alertId: outcome.alertId,
    };
  }

  async handleBiometricSign(rawPayload: unknown, traceId?: string) {
    const parsed = InternalBiometricSignRequestSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const payload = parsed.data;

    const biometric = await this.prisma.userBiometric.findUnique({
      where: { employeeCode: payload.employee_code },
      include: { user: true },
    });

    if (!biometric || !biometric.isActive || !biometric.user.isActive) {
      throw new UnauthorizedException('Credencial biométrica no registrada o inactiva');
    }

    if (!safeEqual(biometric.templateHash, payload.template_hash)) {
      throw new UnauthorizedException('template_hash biométrico no coincide');
    }

    if (!BIOMETRIC_SIGNER_ROLES.has(biometric.user.role)) {
      throw new ForbiddenException(
        `El rol ${biometric.user.role} no está autorizado para firma biométrica de aprobaciones`,
      );
    }

    const signer: AuthUser = {
      sub: biometric.user.id,
      email: biometric.user.email,
      fullName: biometric.user.fullName,
      role: biometric.user.role,
      siteId: biometric.user.siteId,
      authSource: 'local',
    };

    const approval = await this.approvalsService.approveByBiometric(
      payload.approval_id,
      signer,
      `Firma biométrica verificada en ${payload.device_id} (confianza ${payload.confidence}%)`,
      traceId,
    );

    await this.prisma.outboxEvent.create({
      data: {
        eventType: RABBITMQ_EVENT_TYPES.IOT_BIOMETRIC_SIGNED,
        aggregateType: 'approval_requests',
        aggregateId: approval.id,
        siteId: approval.siteId,
        payload: {
          approvalCode: approval.approvalCode,
          signerId: signer.sub,
          deviceId: payload.device_id,
          confidence: payload.confidence,
        } as Prisma.InputJsonValue,
        traceId: traceId ?? null,
        status: OutboxStatus.PENDING,
      },
    });

    this.realtimeGateway.emitEvent({
      event: WS_EVENT_NAMES.APPROVAL_UPDATED,
      approval_id: approval.approvalCode,
      site_id: approval.siteId,
      status: approval.status,
      verification_method: 'BIOMETRIC_PHYSICAL',
      decided_by: signer.fullName,
      decided_at: new Date().toISOString(),
    });

    return {
      status: 'signed',
      approvalId: approval.id,
      approvalCode: approval.approvalCode,
      verificationMethod: approval.verificationMethod,
    };
  }

  async handleOperationalAlert(rawPayload: unknown, traceId?: string) {
    const parsed = InternalOperationalAlertRequestSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const payload = parsed.data;

    // BE-01: Deduplicación defensiva por message_id (mismo patrón que handleQuarantine)
    if (this.redis) {
      const dedupKey = `iot:dedup:operational:${payload.message_id}`;
      try {
        if (this.redis.client.status === 'wait') {
          await this.redis.client.connect();
        }
        const acquired = await this.redis.client.set(dedupKey, '1', 'EX', 86400, 'NX');
        if (acquired === null) {
          return {
            deduplicated: true,
            messageId: payload.message_id,
            warehouseId: payload.warehouse_id,
            suggestionCreated: false,
          };
        }
      } catch {
        // Fallback seguro si Redis no está disponible temporalmente
      }
    }

    const alert = await this.prisma.iotAlert.create({
      data: {
        siteId: payload.site_id,
        warehouseId: payload.warehouse_id,
        deviceId: payload.device_id,
        ruleCode: payload.rule_code,
        severity: AlertSeverity.MEDIA,
        title:
          payload.alert_kind === 'DOOR_OPEN_EXCEEDED'
            ? `Puerta abierta excedida en ${payload.warehouse_id}`
            : `Nivel bajo de tolva en ${payload.warehouse_id}`,
        message: payload.reason,
        payloadJson: payload as unknown as Prisma.InputJsonValue,
      },
    });

    let suggestionCreated = false;
    if (payload.alert_kind === 'HOPPER_LOW') {
      const product = await this.prisma.product.findFirst({ where: { isActive: true } });
      if (product) {
        await this.prisma.reorderSuggestion.create({
          data: {
            siteId: payload.site_id,
            warehouseId: payload.warehouse_id,
            productId: product.id,
            suggestedQty: 150,
            reason: payload.reason,
            sourceRule: payload.rule_code,
            status: ReorderStatus.SUGERIDA,
          },
        });
        suggestionCreated = true;
      }
    }

    await this.auditService.record({
      actorId: payload.device_id,
      role: 'IOT_SERVICE',
      siteId: payload.site_id,
      action: `IOT_${payload.alert_kind}`,
      entityType: 'iot_alerts',
      entityId: alert.id,
      afterJson: { ruleCode: payload.rule_code, suggestionCreated },
      traceId,
    });

    // BE-01: Broadcast tiempo real hacia Digital Twin Web y Alertas Móvil
    this.realtimeGateway.emitEvent({
      event: WS_EVENT_NAMES.ALERT_TRIGGERED,
      alert_id: alert.id,
      rule_code: payload.rule_code,
      site_id: payload.site_id,
      warehouse_id: payload.warehouse_id,
      device_id: payload.device_id,
      severity: 'MEDIA',
      title: alert.title,
      message: alert.message,
      timestamp: new Date().toISOString(),
    });

    return { status: 'alert_created', alertId: alert.id, suggestionCreated };
  }

  private resolveSiteScope(user: AuthUser, requestedSiteId?: string): string | null {
    if (!GLOBAL_SCOPE_ROLES.has(user.role)) {
      if (requestedSiteId && requestedSiteId !== user.siteId) {
        throw new ForbiddenException(`Acceso cross-sede denegado a ${requestedSiteId}`);
      }
      return user.siteId;
    }
    return requestedSiteId ?? null;
  }

  private wrapAiTool(endpoint: string, siteScope: string | null, filters: Record<string, unknown>, data: unknown) {
    return {
      data,
      source: {
        endpoint,
        generated_at: new Date().toISOString(),
        site_scope: siteScope ?? 'GLOBAL',
        filters,
      },
    };
  }

  async getAiKpis(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveSiteScope(user, requestedSiteId);
    const siteFilter = scope ? { siteId: scope } : {};

    const [salesAgg, quarantinedCount, pendingApprovals, activeAlerts, poCount] =
      await Promise.all([
        this.prisma.salesOrder.aggregate({
          where: { ...siteFilter, status: { notIn: ['ANULADA', 'COMPENSADA'] } },
          _sum: { totalAmount: true, totalCost: true },
          _count: true,
        }),
        this.prisma.batch.count({
          where: {
            status: BatchStatus.CUARENTENA_CALIDAD,
            ...(scope ? { inventoryStocks: { some: { warehouse: { siteId: scope } } } } : {}),
          },
        }),
        this.prisma.approvalRequest.count({ where: { ...siteFilter, status: 'PENDIENTE' } }),
        this.prisma.iotAlert.count({ where: { ...siteFilter, status: 'ACTIVA' } }),
        this.prisma.purchaseOrder.count({ where: siteFilter }),
      ]);

    const revenue = Number(salesAgg._sum.totalAmount ?? 0);
    const cost = Number(salesAgg._sum.totalCost ?? 0);
    const grossMarginPct = revenue > 0 ? Number((((revenue - cost) / revenue) * 100).toFixed(2)) : 0;

    return this.wrapAiTool('/api/v1/ai-tools/kpis', scope, { site_id: scope }, {
      revenue_usd: revenue,
      gross_margin_pct: grossMarginPct,
      sales_orders_count: salesAgg._count,
      quarantined_batches_count: quarantinedCount,
      pending_approvals_count: pendingApprovals,
      active_iot_alerts_count: activeAlerts,
      purchase_orders_count: poCount,
    });
  }

  async getAiVaultStatus(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveSiteScope(user, requestedSiteId);
    const warehouses = await this.prisma.warehouse.findMany({
      where: scope ? { siteId: scope } : {},
      include: {
        iotDevices: { select: { id: true, deviceType: true, status: true, lastSeenAt: true } },
        iotAlerts: { where: { status: 'ACTIVA' }, select: { id: true, severity: true, ruleCode: true, title: true } },
      },
      orderBy: { id: 'asc' },
    });

    return this.wrapAiTool('/api/v1/ai-tools/vault-status', scope, { site_id: scope }, warehouses);
  }

  async getAiQuarantinedBatches(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveSiteScope(user, requestedSiteId);
    const batches = await this.prisma.batch.findMany({
      where: {
        status: BatchStatus.CUARENTENA_CALIDAD,
        ...(scope ? { inventoryStocks: { some: { warehouse: { siteId: scope } } } } : {}),
      },
      include: {
        product: { select: { sku: true, name: true } },
        inventoryStocks: {
          include: { warehouse: { select: { id: true, siteId: true, name: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return this.wrapAiTool('/api/v1/ai-tools/quarantined-batches', scope, { site_id: scope }, batches);
  }

  async getAiForecast(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveSiteScope(user, requestedSiteId);
    const suggestions = await this.prisma.reorderSuggestion.findMany({
      where: { ...(scope ? { siteId: scope } : {}), status: ReorderStatus.SUGERIDA },
      include: { product: { select: { sku: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    // BE-03: Lectura cross-schema de solo lectura desde analytics.* (sin modelos Prisma)
    let latestMetrics: Record<string, unknown> | null = null;
    let forecasts: Array<Record<string, unknown> & { stockout_risk_flag?: boolean }> = [];

    try {
      const metricsRows = await this.prisma.$queryRaw<Array<Record<string, unknown>>>`
        SELECT
          run_id,
          model_name,
          model_version,
          target_horizon_days,
          mae,
          rmse,
          mape_pct,
          naive_mae,
          naive_rmse,
          naive_mape_pct,
          beats_baseline,
          meets_target_15pct,
          evaluated_at
        FROM analytics.ml_model_metrics
        ORDER BY evaluated_at DESC
        LIMIT 1
      `;
      latestMetrics = metricsRows[0] ?? null;

      const modelVersion =
        typeof latestMetrics?.model_version === 'string' ? latestMetrics.model_version : null;

      if (scope && modelVersion) {
        forecasts = await this.prisma.$queryRaw<Array<Record<string, unknown> & { stockout_risk_flag?: boolean }>>`
          SELECT
            model_version,
            site_id,
            sku,
            forecast_week_start,
            horizon_days,
            predicted_qty,
            naive_baseline_qty,
            lower_bound_qty,
            upper_bound_qty,
            stockout_risk_flag
          FROM analytics.demand_forecast_14d
          WHERE site_id = ${scope}
            AND model_version = ${modelVersion}
          ORDER BY forecast_week_start ASC, sku ASC
          LIMIT 100
        `;
      } else if (scope) {
        forecasts = await this.prisma.$queryRaw<Array<Record<string, unknown> & { stockout_risk_flag?: boolean }>>`
          SELECT
            model_version,
            site_id,
            sku,
            forecast_week_start,
            horizon_days,
            predicted_qty,
            naive_baseline_qty,
            lower_bound_qty,
            upper_bound_qty,
            stockout_risk_flag
          FROM analytics.demand_forecast_14d
          WHERE site_id = ${scope}
          ORDER BY forecast_week_start ASC, sku ASC
          LIMIT 100
        `;
      } else if (modelVersion) {
        forecasts = await this.prisma.$queryRaw<Array<Record<string, unknown> & { stockout_risk_flag?: boolean }>>`
          SELECT
            model_version,
            site_id,
            sku,
            forecast_week_start,
            horizon_days,
            predicted_qty,
            naive_baseline_qty,
            lower_bound_qty,
            upper_bound_qty,
            stockout_risk_flag
          FROM analytics.demand_forecast_14d
          WHERE model_version = ${modelVersion}
          ORDER BY forecast_week_start ASC, sku ASC
          LIMIT 100
        `;
      } else {
        forecasts = await this.prisma.$queryRaw<Array<Record<string, unknown> & { stockout_risk_flag?: boolean }>>`
          SELECT
            model_version,
            site_id,
            sku,
            forecast_week_start,
            horizon_days,
            predicted_qty,
            naive_baseline_qty,
            lower_bound_qty,
            upper_bound_qty,
            stockout_risk_flag
          FROM analytics.demand_forecast_14d
          ORDER BY forecast_week_start ASC, sku ASC
          LIMIT 100
        `;
      }
    } catch {
      // Fallback seguro si bi-analytics aún no ha creado o poblado analytics.*
      latestMetrics = null;
      forecasts = [];
    }

    const horizonDays =
      typeof latestMetrics?.target_horizon_days === 'number'
        ? latestMetrics.target_horizon_days
        : 14;
    const stockoutRiskCount = forecasts.filter((f) => Boolean(f.stockout_risk_flag)).length;

    return this.wrapAiTool('/api/v1/ai-tools/forecast', scope, { site_id: scope }, {
      horizon_days: horizonDays,
      model_status: forecasts.length > 0 || latestMetrics ? 'active' : 'no_forecast_data_yet',
      model_metrics: latestMetrics,
      forecasts,
      stockout_risk_count: stockoutRiskCount,
      reorder_suggestions: suggestions,
    });
  }

  async getAiBiometricAlerts(user: AuthUser, requestedSiteId?: string) {
    const scope = this.resolveSiteScope(user, requestedSiteId);
    const alerts = await this.prisma.iotAlert.findMany({
      where: {
        ...(scope ? { siteId: scope } : {}),
        ruleCode: { in: ['R-BIO-02', 'R-BIO-03'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    return this.wrapAiTool('/api/v1/ai-tools/biometric-alerts', scope, { site_id: scope }, alerts);
  }
}
