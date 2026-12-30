import { randomInt } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EnvService } from '../../config/env.service';
import {
  ApprovalStatus,
  ApprovalType,
  BatchStatus,
  PurchaseOrderStatus,
  StockMovementType,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { IdempotencyService } from '../../common/services/idempotency.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import { CreatePurchaseOrderDto, CreateReceptionDto, CreateSupplierDto } from './dto/scm.dto';

const PO_APPROVAL_THRESHOLD_USD = 2000;

@Injectable()
export class ScmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly env: EnvService,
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
        receptions: { include: { document: { select: { id: true, originalName: true, sha256Hash: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPurchaseOrder(
    dto: CreatePurchaseOrderDto,
    actor: AuthUser,
    idempotencyKey: string | undefined,
    ip?: string,
    traceId?: string,
  ) {
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && dto.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${dto.siteId}`);
    }

    const effectiveKey = idempotencyKey?.trim();
    return this.idempotency.execute(
      effectiveKey,
      'POST:/api/v1/scm/purchase-orders',
      dto,
      async (tx) => {
        const supplier = await tx.supplier.findUnique({ where: { id: dto.supplierId } });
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

        const po = await tx.purchaseOrder.create({
          data: {
            poNumber,
            siteId: dto.siteId,
            supplierId: dto.supplierId,
            createdBy: actor.sub,
            idempotencyKey: effectiveKey!,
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

        await tx.auditLog.create({
          data: {
            actorId: actor.sub,
            role: actor.role,
            siteId: dto.siteId,
            action: requiresApproval ? 'PO_CREATED_PENDING_APPROVAL' : 'PO_CREATED_AUTO_APPROVED',
            entityType: 'purchase_orders',
            entityId: po.id,
            afterJson: { poNumber, totalAmount, status: po.status },
            ip: ip ?? null,
            traceId: traceId ?? null,
          },
        });

        return {
          statusCode: 201,
          body: { purchaseOrder: po, approvalRequest: approval },
        };
      },
    );
  }

  async createReception(dto: CreateReceptionDto, actor: AuthUser, ip?: string, traceId?: string) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { OR: [{ id: dto.purchaseOrderId }, { poNumber: dto.purchaseOrderId }] },
      include: { items: true, supplier: true },
    });
    if (!po) {
      throw new NotFoundException(`Orden de compra ${dto.purchaseOrderId} no encontrada`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && po.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${po.siteId}`);
    }
    if (
      po.status !== PurchaseOrderStatus.APROBADA &&
      po.status !== PurchaseOrderStatus.RECIBIDA_PARCIAL
    ) {
      throw new ConflictException(
        `Solo se pueden recibir órdenes APROBADAS o RECIBIDA_PARCIAL (actual: ${po.status})`,
      );
    }

    if (this.env.requireReceptionDocument && !dto.documentId) {
      throw new BadRequestException(
        'documentId de evidencia fotográfica SHA-256 es obligatorio según política REQUIRE_RECEPTION_DOCUMENT',
      );
    }

    if (dto.documentId) {
      const doc = await this.prisma.document.findUnique({ where: { id: dto.documentId } });
      if (!doc) {
        throw new NotFoundException(`Documento evidencia ${dto.documentId} no encontrado`);
      }
    }

    const receivedAt = new Date();
    const isOnTime = !po.expectedDate || receivedAt <= po.expectedDate;

    return this.prisma.$transaction(async (tx) => {
      for (const item of dto.items) {
        const poItem = po.items.find((i) => i.id === item.purchaseItemId);
        if (!poItem) {
          throw new NotFoundException(`Item OC ${item.purchaseItemId} no pertenece a ${po.poNumber}`);
        }

        const newQtyReceived = Number(poItem.qtyReceived) + item.qtyReceived;
        await tx.purchaseItem.update({
          where: { id: poItem.id },
          data: { qtyReceived: newQtyReceived },
        });

        let batchId = item.batchId;
        if (batchId) {
          const batch = await tx.batch.findFirst({
            where: { OR: [{ id: batchId }, { qrCode: batchId }] },
          });
          if (!batch) throw new NotFoundException(`Lote ${batchId} no encontrado`);
          batchId = batch.id;
        } else {
          const qrCode = `QR-REC-${new Date().getFullYear()}-${randomInt(10000, 99999)}`;
          const newBatch = await tx.batch.create({
            data: {
              productId: poItem.productId,
              qrCode,
              originFarm: po.supplier.name,
              harvestDate: receivedAt,
              status: BatchStatus.DISPONIBLE,
            },
          });
          batchId = newBatch.id;
        }

        const stock = await tx.inventoryStock.upsert({
          where: { warehouseId_batchId: { warehouseId: item.warehouseId, batchId } },
          update: { qtyOnHand: { increment: item.qtyReceived } },
          create: { warehouseId: item.warehouseId, batchId, qtyOnHand: item.qtyReceived },
        });

        await tx.stockMovement.create({
          data: {
            warehouseId: item.warehouseId,
            batchId,
            movementType: StockMovementType.ENTRADA_COMPRA,
            qtyDelta: item.qtyReceived,
            balanceAfter: stock.qtyOnHand,
            referenceType: 'purchase_orders',
            referenceId: po.id,
            notes: `Recepción OC ${po.poNumber}`,
            createdBy: actor.sub,
            traceId: traceId ?? null,
          },
        });
      }

      const refreshedItems = await tx.purchaseItem.findMany({ where: { purchaseOrderId: po.id } });
      const isComplete = refreshedItems.every((i) => Number(i.qtyReceived) >= Number(i.qtyOrdered));

      const reception = await tx.reception.create({
        data: {
          purchaseOrderId: po.id,
          receivedBy: actor.sub,
          documentId: dto.documentId ?? null,
          isComplete,
          isOnTime,
          notes: dto.notes ?? null,
          receivedAt,
        },
      });

      const nextStatus = isComplete
        ? PurchaseOrderStatus.RECIBIDA_TOTAL
        : PurchaseOrderStatus.RECIBIDA_PARCIAL;

      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: nextStatus },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.sub,
          role: actor.role,
          siteId: po.siteId,
          action: 'SCM_RECEPTION_RECORDED',
          entityType: 'receptions',
          entityId: reception.id,
          afterJson: {
            poNumber: po.poNumber,
            nextStatus,
            isComplete,
            isOnTime,
            documentId: dto.documentId ?? null,
            hasEvidenceDocument: Boolean(dto.documentId),
          },
          ip: ip ?? null,
          traceId: traceId ?? null,
        },
      });

      return { reception, purchaseOrderStatus: nextStatus, isComplete, isOnTime };
    });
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
