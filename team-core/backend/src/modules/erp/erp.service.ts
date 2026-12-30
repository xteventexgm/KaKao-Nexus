import { randomInt } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  ApprovalType,
  BatchStatus,
  OutboxStatus,
  Prisma,
  SalesOrderStatus,
  StockMovementType,
} from '@prisma/client';
import { RABBITMQ_EVENT_TYPES } from '@kakao-nexus/contracts';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { IdempotencyService } from '../../common/services/idempotency.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import {
  CreateAdjustmentDto,
  CreateBatchDto,
  CreateProductDto,
  CreateSaleDto,
} from './dto/erp.dto';

const SHRINKAGE_APPROVAL_THRESHOLD_PCT = 5;

@Injectable()
export class ErpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  async listProducts() {
    return this.prisma.product.findMany({
      where: { isActive: true },
      orderBy: { sku: 'asc' },
    });
  }

  async createProduct(dto: CreateProductDto) {
    return this.prisma.product.create({
      data: {
        sku: dto.sku,
        name: dto.name,
        category: dto.category,
        unit: dto.unit ?? 'KG',
        unitCostUsd: dto.unitCostUsd,
        unitPriceUsd: dto.unitPriceUsd,
        minStockQty: dto.minStockQty ?? 20,
      },
    });
  }

  async listBatches(user: AuthUser) {
    return this.prisma.batch.findMany({
      where: GLOBAL_SCOPE_ROLES.has(user.role)
        ? {}
        : { inventoryStocks: { some: { warehouse: { siteId: user.siteId ?? '__none__' } } } },
      include: {
        product: { select: { sku: true, name: true, unit: true } },
        inventoryStocks: {
          include: { warehouse: { select: { id: true, name: true, siteId: true, dispatchBlocked: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createBatch(dto: CreateBatchDto) {
    return this.prisma.batch.create({
      data: {
        productId: dto.productId,
        qrCode: dto.qrCode,
        originFarm: dto.originFarm,
        harvestDate: new Date(dto.harvestDate),
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
      },
    });
  }

  async getBatchByQr(qrCode: string, user: AuthUser) {
    const batch = await this.prisma.batch.findUnique({
      where: { qrCode },
      include: {
        product: true,
        inventoryStocks: {
          include: { warehouse: { select: { id: true, name: true, siteId: true, dispatchBlocked: true } } },
        },
        stockMovements: {
          orderBy: { createdAt: 'desc' },
          take: 25,
        },
      },
    });
    if (!batch) {
      throw new NotFoundException(`Lote con QR ${qrCode} no encontrado`);
    }

    // H-04: aislamiento estricto de sede para roles no globales
    if (!GLOBAL_SCOPE_ROLES.has(user.role) && batch.inventoryStocks.length > 0) {
      const belongsToSite = batch.inventoryStocks.some((s) => s.warehouse.siteId === user.siteId);
      if (!belongsToSite) {
        throw new ForbiddenException(
          `Acceso cross-sede denegado: el lote ${qrCode} no pertenece a tu sede ${user.siteId}`,
        );
      }
    }

    let climateHistory: unknown[] = [];
    const warehouseIds = batch.inventoryStocks.map((s) => s.warehouseId);
    if (warehouseIds.length > 0) {
      try {
        climateHistory = await this.prisma.$queryRaw<unknown[]>`
          SELECT ts, device_id, warehouse_id, temperature_c, humidity_pct
          FROM iot.telemetry_climate
          WHERE warehouse_id = ${warehouseIds[0]}
          ORDER BY ts DESC
          LIMIT 20
        `;
      } catch {
        climateHistory = [];
      }
    }

    return { ...batch, climateHistory };
  }

  async getPublicBatchByQr(qrCode: string) {
    const batch = await this.prisma.batch.findUnique({
      where: { qrCode },
      select: {
        qrCode: true,
        originFarm: true,
        harvestDate: true,
        expiryDate: true,
        status: true,
        product: { select: { name: true, sku: true } },
        inventoryStocks: { select: { warehouseId: true }, take: 5 },
      },
    });
    if (!batch) {
      throw new NotFoundException(`Lote con QR ${qrCode} no encontrado`);
    }

    let avgTempC: number | null = null;
    let avgHumidityPct: number | null = null;
    let samplesCount = 0;
    const warehouseId = batch.inventoryStocks[0]?.warehouseId;
    if (warehouseId) {
      try {
        const rows = await this.prisma.$queryRaw<
          Array<{ avg_temp: number | null; avg_hum: number | null; cnt: bigint }>
        >`
          SELECT AVG(temperature_c)::double precision AS avg_temp,
                 AVG(humidity_pct)::double precision AS avg_hum,
                 COUNT(*)::bigint AS cnt
          FROM iot.telemetry_climate
          WHERE warehouse_id = ${warehouseId}
        `;
        samplesCount = Number(rows[0]?.cnt ?? 0);
        if (samplesCount > 0) {
          avgTempC = rows[0].avg_temp !== null ? Number(rows[0].avg_temp.toFixed(2)) : null;
          avgHumidityPct = rows[0].avg_hum !== null ? Number(rows[0].avg_hum.toFixed(2)) : null;
        }
      } catch {
        samplesCount = 0;
      }
    }

    return {
      qrCode: batch.qrCode,
      productName: batch.product.name,
      sku: batch.product.sku,
      originFarm: batch.originFarm,
      harvestDate: batch.harvestDate,
      expiryDate: batch.expiryDate,
      status: batch.status,
      climateSummary: { avgTempC, avgHumidityPct, samplesCount },
    };
  }

  async requestQuarantineRelease(
    qrOrId: string,
    reason: string,
    actor: AuthUser,
    ip?: string,
    traceId?: string,
  ) {
    const batch = await this.prisma.batch.findFirst({
      where: { OR: [{ qrCode: qrOrId }, { id: qrOrId }] },
      include: { inventoryStocks: { include: { warehouse: true } } },
    });
    if (!batch) {
      throw new NotFoundException(`Lote ${qrOrId} no encontrado`);
    }
    if (batch.status !== BatchStatus.CUARENTENA_CALIDAD) {
      throw new ConflictException(
        `Solo se puede solicitar liberación de lotes en CUARENTENA_CALIDAD (actual: ${batch.status})`,
      );
    }

    const siteId = batch.inventoryStocks[0]?.warehouse.siteId ?? actor.siteId ?? 'SEDE-MCH';
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && actor.siteId !== siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${siteId}`);
    }

    const existingPending = await this.prisma.approvalRequest.findFirst({
      where: {
        approvalType: ApprovalType.LIBERACION_CUARENTENA,
        entityType: 'batches',
        entityId: batch.id,
        status: ApprovalStatus.PENDIENTE,
      },
    });
    if (existingPending) {
      throw new ConflictException(
        `Ya existe una solicitud pendiente de liberación (${existingPending.approvalCode})`,
      );
    }

    const approvalCode = `APR-${new Date().getFullYear()}-${String(randomInt(1000, 9999))}`;
    const approval = await this.prisma.approvalRequest.create({
      data: {
        approvalCode,
        siteId,
        approvalType: ApprovalType.LIBERACION_CUARENTENA,
        entityType: 'batches',
        entityId: batch.id,
        reason,
        requestedBy: actor.sub,
        status: ApprovalStatus.PENDIENTE,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.sub,
        role: actor.role,
        siteId,
        action: 'QUARANTINE_RELEASE_REQUESTED',
        entityType: 'approval_requests',
        entityId: approval.id,
        afterJson: { approvalCode, batchQr: batch.qrCode, reason },
        ip: ip ?? null,
        traceId: traceId ?? null,
      },
    });

    return approval;
  }

  async createSale(
    dto: CreateSaleDto,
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
      'POST:/api/v1/erp/sales',
      dto,
      async (tx) => {
        const customer = await tx.customer.findFirst({
          where: { OR: [{ id: dto.customerId }, { code: dto.customerId }] },
        });
        if (!customer) {
          throw new NotFoundException(`Cliente ${dto.customerId} no encontrado`);
        }

        // Orden determinista para prevenir deadlocks ante ventas concurrentes multi-lote
        const sortedItems = [...dto.items].sort((a, b) =>
          `${a.warehouseId}:${a.batchId}`.localeCompare(`${b.warehouseId}:${b.batchId}`),
        );

        let totalAmount = 0;
        let totalCost = 0;
        const preparedItems: Array<{
          warehouseId: string;
          batchId: string;
          productId: string;
          qty: number;
          unitPrice: number;
          unitCost: number;
          subtotal: number;
          stockRowId: string;
          balanceAfter: number;
        }> = [];

        for (const item of sortedItems) {
          const batch = await tx.batch.findFirst({
            where: { OR: [{ id: item.batchId }, { qrCode: item.batchId }] },
            include: { product: true },
          });
          if (!batch) {
            throw new NotFoundException(`Lote ${item.batchId} no encontrado`);
          }
          if (batch.status !== BatchStatus.DISPONIBLE) {
            throw new ConflictException(
              `El lote ${batch.qrCode} no está disponible para venta (estado: ${batch.status})`,
            );
          }

          const warehouse = await tx.warehouse.findUnique({ where: { id: item.warehouseId } });
          if (!warehouse) {
            throw new NotFoundException(`Bóveda ${item.warehouseId} no encontrada`);
          }
          if (warehouse.siteId !== dto.siteId) {
            throw new BadRequestException(
              `La bóveda ${warehouse.id} pertenece a ${warehouse.siteId}, no a ${dto.siteId}`,
            );
          }
          if (warehouse.dispatchBlocked) {
            throw new ConflictException(
              `Despachos bloqueados preventivamente en ${warehouse.id}: ${warehouse.blockedReason ?? 'alerta biométrica R-BIO-02'}`,
            );
          }

          const locked = await tx.$queryRaw<Array<{ id: string; qty_on_hand: Prisma.Decimal }>>`
            SELECT id, qty_on_hand
            FROM inventory_stocks
            WHERE warehouse_id = ${warehouse.id} AND batch_id = ${batch.id}
            FOR UPDATE
          `;

          if (locked.length === 0) {
            throw new ConflictException(`Sin stock registrado para lote ${batch.qrCode} en ${warehouse.id}`);
          }

          const available = Number(locked[0].qty_on_hand);
          if (available < item.qty) {
            throw new ConflictException(
              `Stock insuficiente para lote ${batch.qrCode} en ${warehouse.id}: disponible ${available}, solicitado ${item.qty}`,
            );
          }

          const unitPrice = Number(batch.product.unitPriceUsd);
          const unitCost = Number(batch.product.unitCostUsd);
          const subtotal = Number((unitPrice * item.qty).toFixed(2));
          totalAmount += subtotal;
          totalCost += Number((unitCost * item.qty).toFixed(2));

          preparedItems.push({
            warehouseId: warehouse.id,
            batchId: batch.id,
            productId: batch.productId,
            qty: item.qty,
            unitPrice,
            unitCost,
            subtotal,
            stockRowId: locked[0].id,
            balanceAfter: Number((available - item.qty).toFixed(3)),
          });
        }

        const orderNumber = `VTA-${new Date().getFullYear()}-${String(randomInt(100000, 999999))}`;
        const order = await tx.salesOrder.create({
          data: {
            orderNumber,
            siteId: dto.siteId,
            customerId: customer.id,
            createdBy: actor.sub,
            idempotencyKey: effectiveKey!,
            status: SalesOrderStatus.CONFIRMADA,
            totalAmount: Number(totalAmount.toFixed(2)),
            totalCost: Number(totalCost.toFixed(2)),
            traceId: traceId ?? null,
            items: {
              create: preparedItems.map((p) => ({
                productId: p.productId,
                batchId: p.batchId,
                qty: p.qty,
                unitPrice: p.unitPrice,
                unitCost: p.unitCost,
                subtotal: p.subtotal,
              })),
            },
          },
          include: { items: true },
        });

        for (const p of preparedItems) {
          await tx.inventoryStock.update({
            where: { id: p.stockRowId },
            data: { qtyOnHand: p.balanceAfter },
          });

          await tx.stockMovement.create({
            data: {
              warehouseId: p.warehouseId,
              batchId: p.batchId,
              movementType: StockMovementType.SALIDA_VENTA,
              qtyDelta: -p.qty,
              balanceAfter: p.balanceAfter,
              referenceType: 'sales_orders',
              referenceId: order.id,
              notes: `Venta ${order.orderNumber}`,
              createdBy: actor.sub,
              traceId: traceId ?? null,
            },
          });
        }

        await tx.customer.update({
          where: { id: customer.id },
          data: { lastOrderAt: new Date() },
        });

        await tx.outboxEvent.createMany({
          data: [
            {
              eventType: RABBITMQ_EVENT_TYPES.ERP_SALE_CREATED,
              aggregateType: 'sales_orders',
              aggregateId: order.id,
              siteId: dto.siteId,
              payload: {
                salesOrderId: order.id,
                orderNumber: order.orderNumber,
                totalAmount: Number(order.totalAmount),
              },
              traceId: traceId ?? null,
              status: OutboxStatus.PENDING,
            },
            {
              eventType: RABBITMQ_EVENT_TYPES.ERP_INVOICE_REQUESTED,
              aggregateType: 'sales_orders',
              aggregateId: order.id,
              siteId: dto.siteId,
              payload: {
                salesOrderId: order.id,
                orderNumber: order.orderNumber,
                totalAmount: Number(order.totalAmount),
              },
              traceId: traceId ?? null,
              status: OutboxStatus.PENDING,
            },
          ],
        });

        await tx.auditLog.create({
          data: {
            actorId: actor.sub,
            role: actor.role,
            siteId: dto.siteId,
            action: 'ERP_SALE_CREATED',
            entityType: 'sales_orders',
            entityId: order.id,
            afterJson: {
              orderNumber: order.orderNumber,
              totalAmount: Number(order.totalAmount),
              itemsCount: preparedItems.length,
            },
            ip: ip ?? null,
            traceId: traceId ?? null,
          },
        });

        return {
          statusCode: 201,
          body: {
            id: order.id,
            orderNumber: order.orderNumber,
            siteId: order.siteId,
            status: order.status,
            totalAmount: Number(order.totalAmount),
            totalCost: Number(order.totalCost),
            items: order.items,
            createdAt: order.createdAt.toISOString(),
          },
        };
      },
    );
  }

  async createAdjustment(dto: CreateAdjustmentDto, actor: AuthUser, ip?: string, traceId?: string) {
    if (dto.qtyDelta === 0) {
      throw new BadRequestException('qtyDelta debe ser distinto de 0');
    }

    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!warehouse) {
      throw new NotFoundException(`Bóveda ${dto.warehouseId} no encontrada`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && warehouse.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${warehouse.siteId}`);
    }

    const batch = await this.prisma.batch.findFirst({
      where: { OR: [{ id: dto.batchId }, { qrCode: dto.batchId }] },
    });
    if (!batch) {
      throw new NotFoundException(`Lote ${dto.batchId} no encontrado`);
    }

    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; qty_on_hand: Prisma.Decimal }>>`
        SELECT id, qty_on_hand FROM inventory_stocks
        WHERE warehouse_id = ${warehouse.id} AND batch_id = ${batch.id}
        FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundException('Registro de stock no encontrado');
      }

      const currentQty = Number(locked[0].qty_on_hand);
      const nextQty = Number((currentQty + dto.qtyDelta).toFixed(3));
      if (nextQty < 0) {
        throw new ConflictException(`Ajuste inválido: stock resultante negativo (${nextQty})`);
      }

      if (dto.qtyDelta < 0 && currentQty > 0) {
        const shrinkagePct = (Math.abs(dto.qtyDelta) / currentQty) * 100;
        if (shrinkagePct > SHRINKAGE_APPROVAL_THRESHOLD_PCT) {
          const approvalCode = `APR-${new Date().getFullYear()}-${String(randomInt(1000, 9999))}`;
          const approval = await tx.approvalRequest.create({
            data: {
              approvalCode,
              siteId: warehouse.siteId,
              approvalType: ApprovalType.AJUSTE_MERMA,
              entityType: 'inventory_stocks',
              entityId: locked[0].id,
              reason: `Merma ${shrinkagePct.toFixed(1)}% (> ${SHRINKAGE_APPROVAL_THRESHOLD_PCT}%): ${dto.reason}`,
              requestedBy: actor.sub,
              status: ApprovalStatus.PENDIENTE,
            },
          });

          await tx.auditLog.create({
            data: {
              actorId: actor.sub,
              role: actor.role,
              siteId: warehouse.siteId,
              action: 'ERP_SHRINKAGE_APPROVAL_REQUIRED',
              entityType: 'approval_requests',
              entityId: approval.id,
              afterJson: { shrinkagePct: Number(shrinkagePct.toFixed(2)), qtyDelta: dto.qtyDelta },
              ip: ip ?? null,
              traceId: traceId ?? null,
            },
          });

          return {
            status: 'PENDIENTE_APROBACION',
            shrinkagePct: Number(shrinkagePct.toFixed(2)),
            approvalRequest: approval,
          };
        }
      }

      await tx.inventoryStock.update({
        where: { id: locked[0].id },
        data: { qtyOnHand: nextQty },
      });

      const movement = await tx.stockMovement.create({
        data: {
          warehouseId: warehouse.id,
          batchId: batch.id,
          movementType: StockMovementType.AJUSTE_MERMA,
          qtyDelta: dto.qtyDelta,
          balanceAfter: nextQty,
          referenceType: 'inventory_stocks',
          referenceId: locked[0].id,
          notes: dto.reason,
          createdBy: actor.sub,
          traceId: traceId ?? null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.sub,
          role: actor.role,
          siteId: warehouse.siteId,
          action: 'ERP_INVENTORY_ADJUSTED',
          entityType: 'inventory_stocks',
          entityId: locked[0].id,
          beforeJson: { qtyOnHand: currentQty },
          afterJson: { qtyOnHand: nextQty, qtyDelta: dto.qtyDelta, reason: dto.reason },
          ip: ip ?? null,
          traceId: traceId ?? null,
        },
      });

      return { status: 'APLICADO', balanceAfter: nextQty, movement };
    });
  }

  async getKardex(user: AuthUser, warehouseId?: string, batchId?: string, limit = 50, offset = 0) {
    // H-04: aislamiento estricto de sede para roles no globales
    if (!GLOBAL_SCOPE_ROLES.has(user.role) && warehouseId) {
      const wh = await this.prisma.warehouse.findUnique({ where: { id: warehouseId } });
      if (wh && wh.siteId !== user.siteId) {
        throw new ForbiddenException(`Acceso cross-sede denegado a la bóveda ${warehouseId}`);
      }
    }

    const take = Math.min(Math.max(limit, 1), 200);
    const skip = Math.max(offset, 0);
    const where = {
      ...(warehouseId ? { warehouseId } : {}),
      ...(batchId ? { batchId } : {}),
      ...(!GLOBAL_SCOPE_ROLES.has(user.role)
        ? { warehouse: { siteId: user.siteId ?? '__none__' } }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          batch: { select: { qrCode: true, status: true } },
          warehouse: { select: { id: true, siteId: true, name: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        skip,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return { items, total, limit: take, offset: skip };
  }

  async listSales(user: AuthUser) {
    return this.prisma.salesOrder.findMany({
      where: GLOBAL_SCOPE_ROLES.has(user.role) ? {} : { siteId: user.siteId ?? '__none__' },
      include: {
        customer: { select: { code: true, name: true } },
        items: true,
        invoice: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async listInvoices(user: AuthUser) {
    return this.prisma.invoice.findMany({
      where: GLOBAL_SCOPE_ROLES.has(user.role)
        ? {}
        : { salesOrder: { siteId: user.siteId ?? '__none__' } },
      include: {
        salesOrder: { select: { orderNumber: true, siteId: true, status: true } },
      },
      orderBy: { issuedAt: 'desc' },
      take: 100,
    });
  }
}
