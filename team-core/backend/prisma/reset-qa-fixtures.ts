import { ApprovalStatus, BatchStatus, PrismaClient, PurchaseOrderStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function restoreBatchFixture(params: {
  qrCode: string;
  warehouseId: string;
  qtyOnHand: number;
  status: BatchStatus;
  quarantineNote: string | null;
}) {
  const batch = await prisma.batch.findUnique({ where: { qrCode: params.qrCode } });
  if (!batch) {
    return { qrCode: params.qrCode, restored: false, reason: 'No existe en BD; ejecute npm run seed' };
  }

  await prisma.batch.update({
    where: { id: batch.id },
    data: {
      status: params.status,
      quarantineNote: params.quarantineNote,
      updatedAt: new Date(),
    },
  });

  await prisma.inventoryStock.upsert({
    where: {
      warehouseId_batchId: { warehouseId: params.warehouseId, batchId: batch.id },
    },
    update: { qtyOnHand: params.qtyOnHand },
    create: {
      warehouseId: params.warehouseId,
      batchId: batch.id,
      qtyOnHand: params.qtyOnHand,
    },
  });

  return {
    qrCode: params.qrCode,
    warehouseId: params.warehouseId,
    qtyOnHand: params.qtyOnHand,
    status: params.status,
    restored: true,
  };
}

async function main() {
  // Script NO destructivo: nunca borra sales_orders, invoices, stock_movements, audit_logs ni iot_alerts.
  const batches = await Promise.all([
    restoreBatchFixture({
      qrCode: 'QR-DEMO-CONC-001',
      warehouseId: 'BOD-MCH-A',
      qtyOnHand: 5,
      status: BatchStatus.DISPONIBLE,
      quarantineNote: null,
    }),
    restoreBatchFixture({
      qrCode: 'QR-MCH-WEB-001',
      warehouseId: 'BOD-MCH-B',
      qtyOnHand: 50,
      status: BatchStatus.DISPONIBLE,
      quarantineNote: null,
    }),
    restoreBatchFixture({
      qrCode: 'QR-MCH-QUAR-001',
      warehouseId: 'BOD-MCH-B',
      qtyOnHand: 25,
      status: BatchStatus.CUARENTENA_CALIDAD,
      quarantineNote:
        'Fixture QA (H-06): lote en cuarentena preventiva para probar solicitud y aprobación SoD de liberación',
    }),
  ]);

  const unblockedWarehouses = await prisma.warehouse.updateMany({
    where: { id: { in: ['BOD-MCH-A', 'BOD-MCH-B'] } },
    data: { dispatchBlocked: false, blockedReason: null, blockedAt: null },
  });

  const poReset = await prisma.purchaseOrder.updateMany({
    where: { poNumber: 'OC-2027-0042' },
    data: { status: PurchaseOrderStatus.PENDIENTE_APROBACION },
  });

  const approvalReset = await prisma.approvalRequest.updateMany({
    where: { approvalCode: 'APR-2027-0042' },
    data: {
      status: ApprovalStatus.PENDIENTE,
      decidedBy: null,
      decidedAt: null,
      verificationMethod: null,
      decisionNote: null,
    },
  });

  console.log(
    JSON.stringify(
      {
        status: 'qa_fixtures_restored',
        nonDestructive: true,
        preservedTables: ['sales_orders', 'invoices', 'stock_movements', 'audit_logs', 'iot_alerts'],
        batches,
        unblockedWarehouses: unblockedWarehouses.count,
        poReset: poReset.count,
        approvalReset: approvalReset.count,
        timestamp: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((err) => {
    console.error('Error restaurando fixtures QA:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
