import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AlertSeverity, AlertStatus, Prisma } from '@prisma/client';
import { WS_EVENT_NAMES } from '@kakao-nexus/contracts';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RealtimeGateway } from '../iot-bridge/realtime.gateway';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';

export interface AlertsQueryFilters {
  siteId?: string;
  status?: AlertStatus;
  severity?: AlertSeverity;
  ruleCode?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async findAll(user: AuthUser, filters: AlertsQueryFilters) {
    let effectiveSiteId = filters.siteId;
    if (!GLOBAL_SCOPE_ROLES.has(user.role)) {
      if (filters.siteId && filters.siteId !== user.siteId) {
        throw new ForbiddenException(`Acceso cross-sede denegado a ${filters.siteId}`);
      }
      effectiveSiteId = user.siteId ?? '__none__';
    }

    const take = Math.min(Math.max(filters.limit ?? 50, 1), 200);
    const skip = Math.max(filters.offset ?? 0, 0);

    const where: Prisma.IotAlertWhereInput = {
      ...(effectiveSiteId ? { siteId: effectiveSiteId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.severity ? { severity: filters.severity } : {}),
      ...(filters.ruleCode ? { ruleCode: filters.ruleCode } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.iotAlert.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        skip,
      }),
      this.prisma.iotAlert.count({ where }),
    ]);

    return { items, total, limit: take, offset: skip };
  }

  async acknowledge(alertId: string, actor: AuthUser, ip?: string, traceId?: string) {
    const existing = await this.prisma.iotAlert.findUnique({ where: { id: alertId } });
    if (!existing) {
      throw new NotFoundException(`Alerta ${alertId} no encontrada`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && existing.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a alerta de ${existing.siteId}`);
    }

    const acknowledgedAt = new Date();
    const updated = await this.prisma.iotAlert.update({
      where: { id: alertId },
      data: {
        status: AlertStatus.RECONOCIDA,
        acknowledgedBy: actor.sub,
        acknowledgedAt,
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: existing.siteId,
      action: 'ALERT_ACKNOWLEDGED',
      entityType: 'iot_alerts',
      entityId: updated.id,
      beforeJson: { status: existing.status },
      afterJson: {
        status: updated.status,
        acknowledgedBy: updated.acknowledgedBy,
        acknowledgedAt: acknowledgedAt.toISOString(),
      },
      ip,
      traceId,
    });

    this.realtimeGateway.emitEvent({
      event: WS_EVENT_NAMES.ALERT_ACKNOWLEDGED,
      alert_id: updated.id,
      site_id: updated.siteId,
      status: 'RECONOCIDA',
      acknowledged_by: actor.sub,
      acknowledged_at: acknowledgedAt.toISOString(),
    });

    return updated;
  }
}
