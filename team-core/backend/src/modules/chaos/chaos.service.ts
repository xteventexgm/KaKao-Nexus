import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ApprovalStatus, BatchStatus, PurchaseOrderStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { InvoiceConsumer } from '../../infra/rabbitmq/invoice.consumer';
import { AuthUser } from '../../common/types/auth-user.interface';
import { ErpService } from '../erp/erp.service';
import { CircuitBreakerService, CircuitState } from '../ai-proxy/circuit-breaker.service';

@Injectable()
export class ChaosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly erpService: ErpService,
    private readonly invoiceConsumer: InvoiceConsumer,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  async runConcurrencyTest(actor: AuthUser, totalRequests = 20) {
    await this.resetDemoBatch();

    const results = await Promise.allSettled(
      Array.from({ length: totalRequests }, (_, idx) =>
        this.erpService.createSale(
          {
            siteId: 'SEDE-MCH',
            customerId: 'CLI-B2B-001',
            items: [{ warehouseId: 'BOD-MCH-A', batchId: 'QR-DEMO-CONC-001', qty: 1 }],
          },
          actor,
          `chaos-conc-${randomUUID()}-${idx}`,
          'chaos-simulator',
          `chaos-conc-${idx}`,
        ),
      ),
    );

    const succeeded = results.filter((r) => r.status === 'fulfilled').length;
    const conflicts = results.filter((r) => r.status === 'rejected').length;

    const batch = await this.prisma.batch.findUnique({ where: { qrCode: 'QR-DEMO-CONC-001' } });
    const stock = await this.prisma.inventoryStock.findUnique({
      where: { warehouseId_batchId: { warehouseId: 'BOD-MCH-A', batchId: batch!.id } },
    });

    return {
      scenario: 'CONCURRENCY_FOR_UPDATE',
      totalRequests,
      initialStock: 5,
      succeeded,
      conflicts,
      finalStock: Number(stock?.qtyOnHand ?? 0),
    };
  }

  async runIdempotencyTest(actor: AuthUser) {
    await this.resetDemoBatch();
    const key = `chaos-idemp-${randomUUID()}`;
    const payload = {
      siteId: 'SEDE-MCH',
      customerId: 'CLI-B2B-001',
      items: [{ warehouseId: 'BOD-MCH-A', batchId: 'QR-DEMO-CONC-001', qty: 1 }],
    };

    const first = await this.erpService.createSale(payload, actor, key, 'chaos-simulator', 'chaos-idemp-1');
    const second = await this.erpService.createSale(payload, actor, key, 'chaos-simulator', 'chaos-idemp-2');

    const kardexCount = await this.prisma.stockMovement.count({
      where: { referenceType: 'sales_orders', referenceId: first.body.id },
    });

    return {
      scenario: 'IDEMPOTENCY_KEY_REPLAY',
      idempotencyKey: key,
      firstReplayed: first.replayed,
      secondReplayed: second.replayed,
      sameOrderId: first.body.id === second.body.id,
      kardexMovementsCreated: kardexCount,
    };
  }

  toggleOutboxFailure(enabled: boolean) {
    this.invoiceConsumer.setFailureSimulation(enabled);
    return {
      scenario: 'OUTBOX_DLQ_COMPENSATION',
      failureSimulationEnabled: this.invoiceConsumer.isFailureSimulationEnabled(),
    };
  }

  toggleAiCircuit(state: CircuitState) {
    const current = this.circuitBreaker.forceState(state);
    return {
      scenario: 'AI_DEGRADED_MODE',
      circuitState: current,
    };
  }

  async resetDemo() {
    await this.resetDemoBatch();
    await this.resetFixtureBatch('QR-MCH-WEB-001', 'BOD-MCH-B', 50, BatchStatus.DISPONIBLE, null);
    await this.resetFixtureBatch(
      'QR-MCH-QUAR-001',
      'BOD-MCH-B',
      25,
      BatchStatus.CUARENTENA_CALIDAD,
      'Fixture QA (H-06): lote en cuarentena preventiva para probar solicitud y aprobación SoD de liberación',
    );

    await this.prisma.warehouse.updateMany({
      where: { id: { in: ['BOD-MCH-A', 'BOD-MCH-B'] } },
      data: { dispatchBlocked: false, blockedReason: null, blockedAt: null },
    });

    await this.prisma.purchaseOrder.updateMany({
      where: { poNumber: 'OC-2027-0042' },
      data: { status: PurchaseOrderStatus.PENDIENTE_APROBACION },
    });

    await this.prisma.approvalRequest.updateMany({
      where: { approvalCode: 'APR-2027-0042' },
      data: {
        status: ApprovalStatus.PENDIENTE,
        decidedBy: null,
        decidedAt: null,
        verificationMethod: null,
        decisionNote: null,
      },
    });

    this.invoiceConsumer.setFailureSimulation(false);
    this.circuitBreaker.forceState('CLOSED');

    return {
      status: 'reset_ok',
      demoBatchStock: 5,
      demoBatchStatus: BatchStatus.DISPONIBLE,
      qaWebBatch: 'QR-MCH-WEB-001',
      qaQuarantineBatch: 'QR-MCH-QUAR-001',
      warehousesUnblocked: ['BOD-MCH-A', 'BOD-MCH-B'],
      pendingApproval: 'APR-2027-0042',
      aiCircuitState: 'CLOSED',
      outboxFailureSimulation: false,
    };
  }

  private async resetDemoBatch() {
    await this.resetFixtureBatch('QR-DEMO-CONC-001', 'BOD-MCH-A', 5, BatchStatus.DISPONIBLE, null);
  }

  private async resetFixtureBatch(
    qrCode: string,
    warehouseId: string,
    qtyOnHand: number,
    status: BatchStatus,
    quarantineNote: string | null,
  ) {
    const batch = await this.prisma.batch.findUnique({ where: { qrCode } });
    if (!batch) return;
    await this.prisma.batch.update({
      where: { id: batch.id },
      data: { status, quarantineNote },
    });
    await this.prisma.inventoryStock.upsert({
      where: { warehouseId_batchId: { warehouseId, batchId: batch.id } },
      update: { qtyOnHand },
      create: { warehouseId, batchId: batch.id, qtyOnHand },
    });
  }
}
