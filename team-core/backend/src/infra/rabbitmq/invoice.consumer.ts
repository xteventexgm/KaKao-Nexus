import { randomInt } from 'crypto';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { OutboxStatus, Prisma, SalesOrderStatus, StockMovementType } from '@prisma/client';
import * as amqp from 'amqplib';
import { RABBITMQ_EVENT_TYPES } from '@kakao-nexus/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { RabbitMqService } from './rabbitmq.service';
import { EVENTS_EXCHANGE } from './outbox.worker';

export const INVOICE_QUEUE = 'erp.invoice.queue';
export const INVOICE_DLQ = 'erp.invoice.dlq';
const MAX_RETRY_ATTEMPTS = 3;

interface InvoiceEnvelope {
  event_id: string;
  trace_id: string;
  site_id?: string;
  aggregate_id: string;
  payload: {
    salesOrderId?: string;
    orderNumber?: string;
    totalAmount?: number;
  };
}

@Injectable()
export class InvoiceConsumer implements OnModuleInit {
  private readonly logger = new Logger(InvoiceConsumer.name);
  private simulateFailure = false;
  private consuming = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly rabbitMq: RabbitMqService,
  ) {}

  setFailureSimulation(enabled: boolean): void {
    this.simulateFailure = enabled;
    this.logger.warn(`Simulación de fallo en facturación: ${enabled ? 'ACTIVADA' : 'DESACTIVADA'}`);
  }

  isFailureSimulationEnabled(): boolean {
    return this.simulateFailure;
  }

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    void this.startConsuming().catch((err) => {
      this.logger.warn(`InvoiceConsumer esperando RabbitMQ: ${err instanceof Error ? err.message : String(err)}`);
    });
  }

  async startConsuming(): Promise<void> {
    if (this.consuming) {
      return;
    }
    const channel = await this.rabbitMq.connect();
    await channel.assertExchange(EVENTS_EXCHANGE, 'topic', { durable: true });
    await channel.assertQueue(INVOICE_DLQ, { durable: true });
    await channel.assertQueue(INVOICE_QUEUE, { durable: true });
    await channel.bindQueue(INVOICE_QUEUE, EVENTS_EXCHANGE, RABBITMQ_EVENT_TYPES.ERP_INVOICE_REQUESTED);

    this.consuming = true;
    await channel.consume(INVOICE_QUEUE, (msg) => {
      if (!msg) return;
      void this.handleMessage(channel, msg);
    });
    this.logger.log(`Escuchando cola ${INVOICE_QUEUE} (DLQ: ${INVOICE_DLQ})`);
  }

  private async handleMessage(channel: amqp.ConfirmChannel, msg: amqp.ConsumeMessage): Promise<void> {
    const attempts = Number(msg.properties.headers?.['x-attempts'] ?? 0);
    let envelope: InvoiceEnvelope;

    try {
      envelope = JSON.parse(msg.content.toString('utf8')) as InvoiceEnvelope;
    } catch {
      channel.ack(msg);
      return;
    }

    const salesOrderId = envelope.payload?.salesOrderId ?? envelope.aggregate_id;

    try {
      if (this.simulateFailure) {
        throw new Error('FALLO_SIMULADO_SERVICIO_FACTURACION');
      }
      await this.processInvoice(salesOrderId);
      channel.ack(msg);
    } catch (err) {
      const nextAttempts = attempts + 1;
      if (nextAttempts < MAX_RETRY_ATTEMPTS) {
        this.logger.warn(`Reintento ${nextAttempts}/${MAX_RETRY_ATTEMPTS} para venta ${salesOrderId}`);
        channel.sendToQueue(INVOICE_QUEUE, msg.content, {
          persistent: true,
          contentType: 'application/json',
          headers: { ...msg.properties.headers, 'x-attempts': nextAttempts },
        });
        channel.ack(msg);
        return;
      }

      // Agotados los reintentos -> DLQ + compensación automática
      this.logger.error(
        `Venta ${salesOrderId} enviada a DLQ ${INVOICE_DLQ} tras ${nextAttempts} intentos. Ejecutando compensación...`,
      );
      channel.sendToQueue(INVOICE_DLQ, msg.content, {
        persistent: true,
        contentType: 'application/json',
        headers: {
          ...msg.properties.headers,
          'x-attempts': nextAttempts,
          'x-error': err instanceof Error ? err.message : String(err),
        },
      });
      await this.compensateSale(salesOrderId, envelope.trace_id, err instanceof Error ? err.message : String(err));
      channel.ack(msg);
    }
  }

  async processInvoice(salesOrderId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existingInvoice = await tx.invoice.findUnique({ where: { salesOrderId } });
      if (existingInvoice) {
        return;
      }

      const order = await tx.salesOrder.findUnique({ where: { id: salesOrderId } });
      if (!order || order.status !== SalesOrderStatus.CONFIRMADA) {
        return;
      }

      const invoiceNumber = `FAC-${new Date().getFullYear()}-${String(randomInt(100000, 999999))}`;
      await tx.invoice.create({
        data: {
          salesOrderId: order.id,
          invoiceNumber,
          totalAmount: order.totalAmount,
          status: 'EMITIDA',
        },
      });

      await tx.salesOrder.update({
        where: { id: order.id },
        data: { status: SalesOrderStatus.FACTURADA },
      });
    });
  }

  async compensateSale(salesOrderId: string, traceId: string, reason: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findUnique({
        where: { id: salesOrderId },
        include: { items: true },
      });
      if (!order || order.status === SalesOrderStatus.COMPENSADA) {
        return false;
      }

      // Buscar el warehouseId desde el movimiento original de salida
      for (const item of order.items) {
        const origMove = await tx.stockMovement.findFirst({
          where: {
            referenceType: 'sales_orders',
            referenceId: order.id,
            batchId: item.batchId,
            movementType: StockMovementType.SALIDA_VENTA,
          },
        });
        if (!origMove) continue;

        const locked = await tx.$queryRaw<Array<{ id: string; qty_on_hand: Prisma.Decimal }>>`
          SELECT id, qty_on_hand FROM inventory_stocks
          WHERE warehouse_id = ${origMove.warehouseId} AND batch_id = ${item.batchId}
          FOR UPDATE
        `;
        if (locked.length === 0) continue;

        const nextQty = Number(locked[0].qty_on_hand) + Number(item.qty);
        await tx.inventoryStock.update({
          where: { id: locked[0].id },
          data: { qtyOnHand: nextQty },
        });

        await tx.stockMovement.create({
          data: {
            warehouseId: origMove.warehouseId,
            batchId: item.batchId,
            movementType: StockMovementType.COMPENSACION,
            qtyDelta: item.qty,
            balanceAfter: nextQty,
            referenceType: 'sales_orders',
            referenceId: order.id,
            notes: `Compensación automática DLQ: ${reason}`,
            traceId,
          },
        });
      }

      await tx.salesOrder.update({
        where: { id: order.id },
        data: { status: SalesOrderStatus.COMPENSADA },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: RABBITMQ_EVENT_TYPES.ERP_SALE_COMPENSATED,
          aggregateType: 'sales_orders',
          aggregateId: order.id,
          siteId: order.siteId,
          payload: { salesOrderId: order.id, orderNumber: order.orderNumber, reason } as Prisma.InputJsonValue,
          traceId,
          status: OutboxStatus.PENDING,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: 'invoice-consumer-dlq',
          role: 'SYSTEM',
          siteId: order.siteId,
          action: 'ERP_SALE_COMPENSATED',
          entityType: 'sales_orders',
          entityId: order.id,
          afterJson: { status: SalesOrderStatus.COMPENSADA, reason },
          traceId,
        },
      });

      return true;
    });
  }
}
