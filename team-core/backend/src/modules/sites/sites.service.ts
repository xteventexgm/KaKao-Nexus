import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';

@Injectable()
export class SitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listSites(user: AuthUser) {
    const where = GLOBAL_SCOPE_ROLES.has(user.role)
      ? { isActive: true }
      : { id: user.siteId ?? '__none__', isActive: true };

    return this.prisma.site.findMany({
      where,
      include: {
        warehouses: {
          orderBy: { id: 'asc' },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  async listWarehouses(siteId: string, user: AuthUser) {
    if (!GLOBAL_SCOPE_ROLES.has(user.role) && user.siteId !== siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${siteId}`);
    }

    const site = await this.prisma.site.findUnique({ where: { id: siteId } });
    if (!site) {
      throw new NotFoundException(`Sede ${siteId} no encontrada`);
    }

    return this.prisma.warehouse.findMany({
      where: { siteId },
      include: {
        iotDevices: {
          select: { id: true, deviceType: true, status: true, isPhysical: true, lastSeenAt: true },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  async unblockDispatch(warehouseId: string, actor: AuthUser, ip?: string, traceId?: string) {
    const existing = await this.prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!existing) {
      throw new NotFoundException(`Bóveda ${warehouseId} no encontrada`);
    }

    const updated = await this.prisma.warehouse.update({
      where: { id: warehouseId },
      data: {
        dispatchBlocked: false,
        blockedReason: null,
        blockedAt: null,
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: updated.siteId,
      action: 'WAREHOUSE_DISPATCH_UNBLOCKED',
      entityType: 'warehouses',
      entityId: warehouseId,
      beforeJson: { dispatchBlocked: existing.dispatchBlocked, blockedReason: existing.blockedReason },
      afterJson: { dispatchBlocked: false },
      ip,
      traceId,
    });

    return updated;
  }
}
