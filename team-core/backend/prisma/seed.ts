import { createHash } from 'crypto';
import * as bcrypt from 'bcryptjs';
import {
  ApprovalStatus,
  ApprovalType,
  AlertSeverity,
  BatchStatus,
  CustomerSegment,
  CustomerType,
  OpportunityStage,
  PrismaClient,
  PurchaseOrderStatus,
  Role,
} from '@prisma/client';

const prisma = new PrismaClient();

function sha256(value: string): string {
  return `sha256:${createHash('sha256').update(value).digest('hex')}`;
}

async function main() {
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'KakaoNexusDemo2026!';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  // 1. Sedes
  const sites = [
    {
      id: 'SEDE-MCH',
      name: 'Machala (Matriz)',
      city: 'Machala',
      roleDesc: 'Acopio, fermentación controlada, bóveda principal y centro de mando',
    },
    {
      id: 'SEDE-GYE',
      name: 'Guayaquil (Planta y Hub Portuario)',
      city: 'Guayaquil',
      roleDesc: 'Planta de procesamiento, chocolatería fina y hub logístico portuario',
    },
    {
      id: 'SEDE-UIO',
      name: 'Quito (Distribución Sierra)',
      city: 'Quito',
      roleDesc: 'Centro de distribución Sierra y boutique insignia',
    },
  ];

  for (const site of sites) {
    await prisma.site.upsert({
      where: { id: site.id },
      update: site,
      create: site,
    });
  }

  // 2. Bóvedas / Bodegas (5)
  const warehouses = [
    { id: 'BOD-MCH-A', siteId: 'SEDE-MCH', name: 'Bóveda A — Exportación', type: 'BOVEDA_CLIMATIZADA' },
    { id: 'BOD-MCH-B', siteId: 'SEDE-MCH', name: 'Bóveda B — Materia Prima', type: 'BOVEDA_CLIMATIZADA' },
    { id: 'BOD-GYE-PT', siteId: 'SEDE-GYE', name: 'Bóveda Producto Terminado', type: 'BOVEDA_CLIMATIZADA' },
    { id: 'BOD-GYE-TL', siteId: 'SEDE-GYE', name: 'Tolva Cacao Tostado', type: 'TOLVA' },
    { id: 'BOD-UIO-BQ', siteId: 'SEDE-UIO', name: 'Bodega Boutique Climatizada', type: 'BOUTIQUE' },
  ];

  for (const wh of warehouses) {
    await prisma.warehouse.upsert({
      where: { id: wh.id },
      update: wh,
      create: wh,
    });
  }

  // 3. Usuarios (7: incluye 2 GERENTE_SEDE para pruebas cross-sede)
  const usersData = [
    { email: 'admin@aureakakao.ec', fullName: 'Admin Plataforma', role: Role.SUPER_ADMIN, siteId: null },
    { email: 'gerencia@aureakakao.ec', fullName: 'Valeria Mendoza (GG)', role: Role.GERENTE_GENERAL, siteId: null },
    { email: 'gerente.mch@aureakakao.ec', fullName: 'Carlos Ortega (MCH)', role: Role.GERENTE_SEDE, siteId: 'SEDE-MCH' },
    { email: 'gerente.uio@aureakakao.ec', fullName: 'Sofía Paredes (UIO)', role: Role.GERENTE_SEDE, siteId: 'SEDE-UIO' },
    { email: 'bodega.mch@aureakakao.ec', fullName: 'Mateo Vera (Operador)', role: Role.OPERADOR_BODEGA, siteId: 'SEDE-MCH' },
    { email: 'ventas.mch@aureakakao.ec', fullName: 'Lucía Ramírez (CRM)', role: Role.VENDEDOR_CRM, siteId: 'SEDE-MCH' },
    { email: 'auditor@aureakakao.ec', fullName: 'Andrés Salazar (Auditor)', role: Role.AUDITOR, siteId: null },
  ];

  const userMap = new Map<string, string>();
  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, role: u.role, siteId: u.siteId, passwordHash },
      create: { ...u, passwordHash },
    });
    userMap.set(u.email, user.id);
  }

  // 4. Dispositivos IoT (7)
  const devices = [
    { id: 'bio-01', siteId: 'SEDE-MCH', warehouseId: 'BOD-MCH-A', deviceType: 'BIOMETRIC', isPhysical: true },
    { id: 'env-01', siteId: 'SEDE-MCH', warehouseId: 'BOD-MCH-A', deviceType: 'CLIMATE', isPhysical: false },
    { id: 'env-02', siteId: 'SEDE-GYE', warehouseId: 'BOD-GYE-PT', deviceType: 'CLIMATE', isPhysical: false },
    { id: 'env-03', siteId: 'SEDE-UIO', warehouseId: 'BOD-UIO-BQ', deviceType: 'CLIMATE', isPhysical: false },
    { id: 'door-01', siteId: 'SEDE-MCH', warehouseId: 'BOD-MCH-A', deviceType: 'DOOR', isPhysical: false },
    { id: 'door-02', siteId: 'SEDE-UIO', warehouseId: 'BOD-UIO-BQ', deviceType: 'DOOR', isPhysical: false },
    { id: 'stock-01', siteId: 'SEDE-GYE', warehouseId: 'BOD-GYE-TL', deviceType: 'STOCK', isPhysical: false },
  ];

  for (const dev of devices) {
    await prisma.iotDevice.upsert({
      where: { id: dev.id },
      update: dev,
      create: dev,
    });
  }

  // 5. Vinculación biométrica demo (solo SHA-256 hash)
  const ggId = userMap.get('gerencia@aureakakao.ec')!;
  await prisma.userBiometric.upsert({
    where: { userId: ggId },
    update: {
      employeeCode: 'EMP-GER-001',
      templateHash: sha256('AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE'),
      deviceId: 'bio-01',
      isActive: true,
    },
    create: {
      userId: ggId,
      employeeCode: 'EMP-GER-001',
      templateHash: sha256('AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE'),
      deviceId: 'bio-01',
      isActive: true,
    },
  });

  // 6. Reglas dinámicas IoT (4)
  const iotRules = [
    {
      code: 'R-CLIM-01',
      name: 'Excursión térmica / humedad cacao',
      description: 'Temp > 22.0 °C o Humedad > 65% en 2 lecturas seguidas (o pico > 25 °C)',
      severity: AlertSeverity.CRITICA,
      paramsJson: { tempMaxC: 22.0, humidityMaxPct: 65.0, consecutiveCount: 2, peakTempC: 25.0 },
    },
    {
      code: 'R-BIO-02',
      name: 'Bloqueo preventivo biométrico',
      description: '3 intentos de huella denegados consecutivos en bio-01 dentro de 2 min',
      severity: AlertSeverity.CRITICA,
      paramsJson: { maxDenied: 3, windowSeconds: 120, blockDispatch: true },
    },
    {
      code: 'R-BIO-03',
      name: 'Firma biométrica de aprobaciones críticas',
      description: 'Evento FINGERPRINT_MATCH con mode=APPROVAL_SIGN y approval_id válido',
      severity: AlertSeverity.ALTA,
      paramsJson: { mode: 'APPROVAL_SIGN', requireSoD: true },
    },
    {
      code: 'R-OPS-04',
      name: 'Puerta abierta / nivel bajo en tolva',
      description: 'Puerta abierta > 120 s o nivel tolva stock-01 < 20%',
      severity: AlertSeverity.MEDIA,
      paramsJson: { doorOpenMaxSeconds: 120, hopperMinPct: 20.0 },
    },
  ];

  for (const rule of iotRules) {
    await prisma.iotAlertRule.upsert({
      where: { code: rule.code },
      update: rule,
      create: rule,
    });
  }

  // 7. Reglas de aprobación
  const approvalRules = [
    {
      code: 'APR-OC-2000',
      approvalType: ApprovalType.ORDEN_COMPRA,
      thresholdVal: 2000.0,
      description: 'Toda OC superior a USD 2,000 requiere aprobación formal con SoD',
    },
    {
      code: 'APR-MERMA-5',
      approvalType: ApprovalType.AJUSTE_MERMA,
      thresholdVal: 5.0,
      description: 'Ajustes de merma > 5% requieren aprobación gerencial',
    },
    {
      code: 'APR-CUARENTENA',
      approvalType: ApprovalType.LIBERACION_CUARENTENA,
      thresholdVal: 0.0,
      description: 'Liberación de lote en CUARENTENA_CALIDAD requiere firma gerencial/calidad',
    },
  ];

  for (const ar of approvalRules) {
    await prisma.approvalRule.upsert({
      where: { code: ar.code },
      update: ar,
      create: ar,
    });
  }

  // 8. Productos de cacao fino de aroma
  const products = [
    { sku: 'CAC-ARR-001', name: 'Cacao Arriba Exportación (Grano)', category: 'MATERIA_PRIMA', unit: 'KG', unitCostUsd: 4.2, unitPriceUsd: 7.5, minStockQty: 100 },
    { sku: 'CAC-COB-070', name: 'Cobertura Fina 70% Cacao', category: 'COBERTURA', unit: 'KG', unitCostUsd: 8.5, unitPriceUsd: 16.0, minStockQty: 40 },
    { sku: 'CAC-NIB-001', name: 'Nibs de Cacao Tostado', category: 'DERIVADOS', unit: 'KG', unitCostUsd: 7.0, unitPriceUsd: 13.5, minStockQty: 25 },
    { sku: 'CAC-BAR-075', name: 'Barra Premium Origen El Oro 75%', category: 'CHOCOLATERIA', unit: 'UND', unitCostUsd: 2.1, unitPriceUsd: 5.5, minStockQty: 50 },
  ];

  const productMap = new Map<string, string>();
  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: p,
      create: p,
    });
    productMap.set(p.sku, product.id);
  }

  // 9. Lotes QR y Stock Demo (= 5 para Chaos Simulator / k6)
  const batchDemo = await prisma.batch.upsert({
    where: { qrCode: 'QR-DEMO-CONC-001' },
    update: { status: BatchStatus.DISPONIBLE, quarantineNote: null },
    create: {
      productId: productMap.get('CAC-ARR-001')!,
      qrCode: 'QR-DEMO-CONC-001',
      originFarm: 'Finca Santa Rosa — El Oro',
      harvestDate: new Date('2026-11-15'),
      expiryDate: new Date('2028-11-15'),
      status: BatchStatus.DISPONIBLE,
    },
  });

  await prisma.inventoryStock.upsert({
    where: { warehouseId_batchId: { warehouseId: 'BOD-MCH-A', batchId: batchDemo.id } },
    update: { qtyOnHand: 5 },
    create: { warehouseId: 'BOD-MCH-A', batchId: batchDemo.id, qtyOnHand: 5 },
  });

  const batchGye = await prisma.batch.upsert({
    where: { qrCode: 'QR-GYE-COB-001' },
    update: { status: BatchStatus.DISPONIBLE },
    create: {
      productId: productMap.get('CAC-COB-070')!,
      qrCode: 'QR-GYE-COB-001',
      originFarm: 'Asociación Río Jubones — El Oro',
      harvestDate: new Date('2026-10-20'),
      expiryDate: new Date('2027-10-20'),
      status: BatchStatus.DISPONIBLE,
    },
  });

  await prisma.inventoryStock.upsert({
    where: { warehouseId_batchId: { warehouseId: 'BOD-GYE-PT', batchId: batchGye.id } },
    update: { qtyOnHand: 120 },
    create: { warehouseId: 'BOD-GYE-PT', batchId: batchGye.id, qtyOnHand: 120 },
  });

  // 9b. Fixtures QA independientes (REQ-QA-02 / QA-01 / H-06) en BOD-MCH-B
  const batchWebQa = await prisma.batch.upsert({
    where: { qrCode: 'QR-MCH-WEB-001' },
    update: { status: BatchStatus.DISPONIBLE, quarantineNote: null },
    create: {
      productId: productMap.get('CAC-ARR-001')!,
      qrCode: 'QR-MCH-WEB-001',
      originFarm: 'Finca El Paraíso — El Oro',
      harvestDate: new Date('2026-11-20'),
      expiryDate: new Date('2028-11-20'),
      status: BatchStatus.DISPONIBLE,
    },
  });

  await prisma.inventoryStock.upsert({
    where: { warehouseId_batchId: { warehouseId: 'BOD-MCH-B', batchId: batchWebQa.id } },
    update: { qtyOnHand: 50 },
    create: { warehouseId: 'BOD-MCH-B', batchId: batchWebQa.id, qtyOnHand: 50 },
  });

  const batchQuarantineQa = await prisma.batch.upsert({
    where: { qrCode: 'QR-MCH-QUAR-001' },
    update: {
      status: BatchStatus.CUARENTENA_CALIDAD,
      quarantineNote:
        'Fixture QA (H-06): lote en cuarentena preventiva para probar solicitud y aprobación SoD de liberación',
    },
    create: {
      productId: productMap.get('CAC-ARR-001')!,
      qrCode: 'QR-MCH-QUAR-001',
      originFarm: 'Asociación Santa Rosa — El Oro',
      harvestDate: new Date('2026-11-10'),
      expiryDate: new Date('2028-11-10'),
      status: BatchStatus.CUARENTENA_CALIDAD,
      quarantineNote:
        'Fixture QA (H-06): lote en cuarentena preventiva para probar solicitud y aprobación SoD de liberación',
    },
  });

  await prisma.inventoryStock.upsert({
    where: { warehouseId_batchId: { warehouseId: 'BOD-MCH-B', batchId: batchQuarantineQa.id } },
    update: { qtyOnHand: 25 },
    create: { warehouseId: 'BOD-MCH-B', batchId: batchQuarantineQa.id, qtyOnHand: 25 },
  });

  // 10. Clientes y oportunidades demo
  const customer1 = await prisma.customer.upsert({
    where: { code: 'CLI-B2B-001' },
    update: {},
    create: {
      siteId: 'SEDE-MCH',
      code: 'CLI-B2B-001',
      name: 'Chocolatier Zürich Exports S.A.',
      taxId: '0790012345001',
      email: 'compras@zurichexports.example',
      customerType: CustomerType.B2B,
      segment: CustomerSegment.ORO,
    },
  });

  const existingOpp = await prisma.opportunity.findFirst({
    where: { customerId: customer1.id, title: 'Contrato anual exportación cacao Arriba' },
  });
  if (!existingOpp) {
    await prisma.opportunity.create({
      data: {
        customerId: customer1.id,
        title: 'Contrato anual exportación cacao Arriba',
        stage: OpportunityStage.NEGOCIACION,
        expectedValueUsd: 48000,
        probabilityPct: 75,
        expectedCloseDate: new Date('2027-02-28'),
      },
    });
  }

  // 11. Proveedor y OC > USD 2,000 en PENDIENTE_APROBACION (para demo huella física bio-01)
  const supplier = await prisma.supplier.upsert({
    where: { code: 'PROV-ORO-001' },
    update: {},
    create: {
      code: 'PROV-ORO-001',
      name: 'Cooperativa Cacaotera El Oro Verde',
      taxId: '0791234567001',
      email: 'ventas@eloroverde.example',
      leadTimeDays: 4,
    },
  });

  const gerenteMchId = userMap.get('gerente.mch@aureakakao.ec')!;
  const po = await prisma.purchaseOrder.upsert({
    where: { poNumber: 'OC-2027-0042' },
    update: {},
    create: {
      poNumber: 'OC-2027-0042',
      siteId: 'SEDE-MCH',
      supplierId: supplier.id,
      createdBy: gerenteMchId,
      status: PurchaseOrderStatus.PENDIENTE_APROBACION,
      totalAmount: 4800.0,
      expectedDate: new Date('2027-01-12'),
      notes: 'Compra urgente de lote cacao fino de aroma para exportación',
      items: {
        create: [
          {
            productId: productMap.get('CAC-ARR-001')!,
            qtyOrdered: 1000,
            unitCost: 4.8,
            subtotal: 4800.0,
          },
        ],
      },
    },
  });

  await prisma.approvalRequest.upsert({
    where: { approvalCode: 'APR-2027-0042' },
    update: {},
    create: {
      approvalCode: 'APR-2027-0042',
      siteId: 'SEDE-MCH',
      approvalType: ApprovalType.ORDEN_COMPRA,
      entityType: 'purchase_orders',
      entityId: po.id,
      amountUsd: 4800.0,
      reason: 'OC > USD 2,000 pendiente de aprobación gerencial / firma biométrica bio-01',
      requestedBy: gerenteMchId,
      status: ApprovalStatus.PENDIENTE,
    },
  });

  console.log('Seed KAKAO NEXUS completado:', {
    sites: sites.length,
    warehouses: warehouses.length,
    users: usersData.length,
    devices: devices.length,
    iotRules: iotRules.length,
    demoBatch: batchDemo.qrCode,
    pendingApproval: 'APR-2027-0042',
  });
}

main()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
