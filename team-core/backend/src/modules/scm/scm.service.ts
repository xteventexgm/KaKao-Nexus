import { randomInt } from 'crypto';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, ApprovalType, PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import { CreatePurchaseOrderDto, CreateSupplierDto } from './dto/scm.dto';

const PO_APPROVAL_THRESHOLD_USD = 2000;

@Injectable()
export class ScmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listSuppliers() {
    return this.prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async createSupplier(dto: CreateSupplierDto) {
    return this.prisma.supplier.create({
      data: {
        code: dto.code,
        name: dto.name,
        taxId: dto.taxId ?? null,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        leadTimeDays: dto.leadTimeDays ?? 5,
      },
    });
  }

  async listPurchaseOrders(user: AuthUser) {
    return this.prisma.purchaseOrder.findMany({
      where: GLOBAL_SCOPE_ROLES.has(user.role) ? {} : { siteId: user.siteId ?? '__none__' },
      include: {
        supplier: { select: { code: true, name: true } },
        creator: { select: { id: true, fullName: true, email: true } },
        items: { include: { product: { select: { sku: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPurchaseOrder(
    dto: CreatePurchaseOrderDto,
    actor: AuthUser,
    idempotencyKey?: string,
    ip?: string,
    traceId?: string,
  ) {
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && dto.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${dto.siteId}`);
    }

    const supplier = await this.prisma.supplier.findUnique({ where: { id: dto.supplierId } });
    if (!supplier) {
      throw new NotFoundException(`Proveedor ${dto.supplierId} no encontrado`);
    }

    const computedItems = dto.items.map((item) => ({
      productId: item.productId,
      qtyOrdered: item.qtyOrdered,
      unitCost: item.unitCost,
      subtotal: Number((item.qtyOrdered * item.unitCost).toFixed(2)),
    }));
    const totalAmount = Number(
      computedItems.reduce((acc, i) => acc + i.subtotal, 0).toFixed(2),
    );

    const requiresApproval = totalAmount > PO_APPROVAL_THRESHOLD_USD;
    const suffix = `${new Date().getFullYear()}-${String(randomInt(1000, 9999))}`;
    const poNumber = `OC-${suffix}`;
    const approvalCode = `APR-${suffix}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.create({
        data: {
          poNumber,
          siteId: dto.siteId,
          supplierId: dto.supplierId,
          createdBy: actor.sub,
          idempotencyKey: idempotencyKey ?? null,
          status: requiresApproval
            ? PurchaseOrderStatus.PENDIENTE_APROBACION
            : PurchaseOrderStatus.APROBADA,
          totalAmount,
          expectedDate: dto.expectedDate ? new Date(dto.expectedDate) : null,
          notes: dto.notes ?? null,
          items: { create: computedItems },
        },
        include: { items: true },
      });

      let approval = null;
      if (requiresApproval) {
        approval = await tx.approvalRequest.create({
          data: {
            approvalCode,
            siteId: dto.siteId,
            approvalType: ApprovalType.ORDEN_COMPRA,
            entityType: 'purchase_orders',
            entityId: po.id,
            amountUsd: totalAmount,
            reason: `OC > USD ${PO_APPROVAL_THRESHOLD_USD} requiere aprobación formal con SoD`,
            requestedBy: actor.sub,
            status: ApprovalStatus.PENDIENTE,
          },
        });
      }

      return { purchaseOrder: po, approvalRequest: approval };
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: dto.siteId,
      action: requiresApproval ? 'PO_CREATED_PENDING_APPROVAL' : 'PO_CREATED_AUTO_APPROVED',
      entityType: 'purchase_orders',
      entityId: result.purchaseOrder.id,
      afterJson: { poNumber, totalAmount, status: result.purchaseOrder.status },
      ip,
      traceId,
    });

    return result;
  }

  async listReorderSuggestions(user: AuthUser) {
    return this.prisma.reorderSuggestion.findMany({
      where: GLOBAL_SCOPE_ROLES.has(user.role) ? {} : { siteId: user.siteId ?? '__none__' },
      include: {
        product: { select: { sku: true, name: true } },
        warehouse: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
