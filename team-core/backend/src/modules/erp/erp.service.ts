import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import { CreateBatchDto, CreateProductDto } from './dto/erp.dto';

@Injectable()
export class ErpService {
  constructor(private readonly prisma: PrismaService) {}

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

  async getBatchByQr(qrCode: string) {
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

    // Lectura cross-schema parametrizada hacia `iot.telemetry_climate` (TimescaleDB).
    // Si Auto 1 aún no ha creado la hypertable en este entorno, devuelve [].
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

    return {
      ...batch,
      climateHistory,
    };
  }

  async getKardex(warehouseId?: string, batchId?: string, limit = 50, offset = 0) {
    const take = Math.min(Math.max(limit, 1), 200);
    const skip = Math.max(offset, 0);
    const where = {
      ...(warehouseId ? { warehouseId } : {}),
      ...(batchId ? { batchId } : {}),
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
