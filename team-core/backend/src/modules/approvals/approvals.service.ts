import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  ApprovalType,
  BatchStatus,
  PurchaseOrderStatus,
  VerificationMethod,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import { DecideApprovalDto } from './dto/decide-approval.dto';

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(user: AuthUser, status?: ApprovalStatus) {
    const where = {
      ...(!GLOBAL_SCOPE_ROLES.has(user.role) ? { siteId: user.siteId ?? '__none__' } : {}),
      ...(status ? { status } : {}),
    };

    return this.prisma.approvalRequest.findMany({
      where,
      include: {
        requester: { select: { id: true, fullName: true, email: true, role: true } },
        decider: { select: { id: true, fullName: true, email: true, role: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async findOne(idOrCode: string, user: AuthUser) {
    const request = await this.prisma.approvalRequest.findFirst({
      where: { OR: [{ id: idOrCode }, { approvalCode: idOrCode }] },
      include: {
        requester: { select: { id: true, fullName: true, email: true, role: true } },
        decider: { select: { id: true, fullName: true, email: true, role: true } },
      },
    });
    if (!request) {
      throw new NotFoundException(`Solicitud de aprobación ${idOrCode} no encontrada`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(user.role) && user.siteId !== request.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${request.siteId}`);
    }
    return request;
  }

  async decide(
    idOrCode: string,
    dto: DecideApprovalDto,
    actor: AuthUser,
    ip?: string,
    traceId?: string,
  ) {
    return this.applyDecision(
      idOrCode,
      dto.decision,
      actor,
      dto.verificationMethod ?? VerificationMethod.WEB,
      dto.decisionNote,
      ip,
      traceId,
    );
  }

  async approveByBiometric(
    idOrCode: string,
    signer: AuthUser,
    note?: string,
    traceId?: string,
  ) {
    return this.applyDecision(
      idOrCode,
      ApprovalStatus.APROBADA,
      signer,
      VerificationMethod.BIOMETRIC_PHYSICAL,
      note ?? 'Firma biométrica física verificada en terminal bio-01',
      undefined,
      traceId,
    );
  }

  private async applyDecision(
    idOrCode: string,
    decision: 'APROBADA' | 'RECHAZADA',
    actor: AuthUser,
    verificationMethod: VerificationMethod,
    decisionNote?: string,
    ip?: string,
    traceId?: string,
  ) {
    const existing = await this.prisma.approvalRequest.findFirst({
      where: { OR: [{ id: idOrCode }, { approvalCode: idOrCode }] },
    });
    if (!existing) {
      throw new NotFoundException(`Solicitud de aprobación ${idOrCode} no encontrada`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && actor.siteId !== existing.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${existing.siteId}`);
    }
    if (existing.status !== ApprovalStatus.PENDIENTE) {
      throw new ConflictException(`La solicitud ${existing.approvalCode} ya fue decidida (${existing.status})`);
    }
    if (existing.requestedBy === actor.sub) {
      throw new ForbiddenException(
        'Violación de Segregación de Funciones (SoD): quien crea la solicitud no puede aprobarla ni rechazarla',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const approval = await tx.approvalRequest.update({
        where: { id: existing.id },
        data: {
          status: decision,
          decidedBy: actor.sub,
          verificationMethod,
          decisionNote: decisionNote ?? null,
          decidedAt: new Date(),
        },
      });

      if (existing.approvalType === ApprovalType.ORDEN_COMPRA) {
        await tx.purchaseOrder.update({
          where: { id: existing.entityId },
          data: {
            status:
              decision === ApprovalStatus.APROBADA
                ? PurchaseOrderStatus.APROBADA
                : PurchaseOrderStatus.RECHAZADA,
          },
        });
      } else if (
        existing.approvalType === ApprovalType.LIBERACION_CUARENTENA &&
        decision === ApprovalStatus.APROBADA
      ) {
        await tx.batch.update({
          where: { id: existing.entityId },
          data: { status: BatchStatus.DISPONIBLE, quarantineNote: null },
        });
      }

      return approval;
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: existing.siteId,
      action:
        verificationMethod === VerificationMethod.BIOMETRIC_PHYSICAL
          ? 'APPROVAL_BIOMETRIC_SIGNED'
          : `APPROVAL_${decision}`,
      entityType: 'approval_requests',
      entityId: updated.id,
      beforeJson: { status: existing.status },
      afterJson: {
        status: updated.status,
        approvalCode: updated.approvalCode,
        verificationMethod: updated.verificationMethod,
        decisionNote: updated.decisionNote,
      },
      ip,
      traceId,
    });

    return updated;
  }
}
