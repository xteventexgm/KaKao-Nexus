import { ForbiddenException } from '@nestjs/common';
import { ApprovalStatus, ApprovalType, PurchaseOrderStatus, Role, VerificationMethod } from '@prisma/client';
import { ApprovalsService } from '../../src/modules/approvals/approvals.service';
import { PrismaService } from '../../src/infra/prisma/prisma.service';
import { AuditService } from '../../src/modules/audit/audit.service';

describe('ApprovalsService — Segregación de Funciones (SoD)', () => {
  const baseRequest = {
    id: 'apr-1',
    approvalCode: 'APR-2027-0042',
    siteId: 'SEDE-MCH',
    approvalType: ApprovalType.ORDEN_COMPRA,
    entityType: 'purchase_orders',
    entityId: 'po-1',
    requestedBy: 'user-creator',
    status: ApprovalStatus.PENDIENTE,
  };

  it('bloquea con 403 si el creador intenta aprobar su propia solicitud (SoD)', async () => {
    const prisma = {
      approvalRequest: { findFirst: jest.fn().mockResolvedValue(baseRequest) },
    } as unknown as PrismaService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;

    const service = new ApprovalsService(prisma, audit);
    await expect(
      service.decide(
        'APR-2027-0042',
        { decision: 'APROBADA', verificationMethod: 'WEB' },
        {
          sub: 'user-creator',
          email: 'gerente.mch@aureakakao.ec',
          fullName: 'Carlos Ortega',
          role: Role.GERENTE_SEDE,
          siteId: 'SEDE-MCH',
          authSource: 'local',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('aprueba una OC con un usuario distinto y actualiza el estado de la OC + auditoría', async () => {
    const updatedApproval = {
      ...baseRequest,
      status: ApprovalStatus.APROBADA,
      decidedBy: 'user-gg',
      verificationMethod: VerificationMethod.BIOMETRIC_PHYSICAL,
      decisionNote: 'OK bio-01',
    };

    const tx = {
      approvalRequest: { update: jest.fn().mockResolvedValue(updatedApproval) },
      purchaseOrder: { update: jest.fn().mockResolvedValue({ id: 'po-1', status: PurchaseOrderStatus.APROBADA }) },
      batch: { update: jest.fn() },
    };

    const prisma = {
      approvalRequest: { findFirst: jest.fn().mockResolvedValue(baseRequest) },
      $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    } as unknown as PrismaService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;

    const service = new ApprovalsService(prisma, audit);
    const result = await service.approveByBiometric('APR-2027-0042', {
      sub: 'user-gg',
      email: 'gerencia@aureakakao.ec',
      fullName: 'Valeria Mendoza',
      role: Role.GERENTE_GENERAL,
      siteId: null,
      authSource: 'local',
    });

    expect(result.status).toBe(ApprovalStatus.APROBADA);
    expect(result.verificationMethod).toBe(VerificationMethod.BIOMETRIC_PHYSICAL);
    expect(tx.purchaseOrder.update).toHaveBeenCalledWith({
      where: { id: 'po-1' },
      data: { status: PurchaseOrderStatus.APROBADA },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'APPROVAL_BIOMETRIC_SIGNED' }),
    );
  });
});
