import { Injectable, NotFoundException } from '@nestjs/common';
import { OutboxStatus, Prisma } from '@prisma/client';
import { RABBITMQ_EVENT_TYPES } from '@kakao-nexus/contracts';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/types/auth-user.interface';
import { UpdateRuleDto } from './dto/update-rule.dto';

@Injectable()
export class RulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll() {
    return this.prisma.iotAlertRule.findMany({
      orderBy: { code: 'asc' },
    });
  }

  async updateByCode(
    code: string,
    dto: UpdateRuleDto,
    actor: AuthUser,
    ip?: string,
    traceId?: string,
  ) {
    const existing = await this.prisma.iotAlertRule.findUnique({ where: { code } });
    if (!existing) {
      throw new NotFoundException(`Regla IoT ${code} no encontrada`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const rule = await tx.iotAlertRule.update({
        where: { code },
        data: {
          ...(dto.paramsJson !== undefined ? { paramsJson: dto.paramsJson as Prisma.InputJsonValue } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          updatedBy: actor.sub,
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: RABBITMQ_EVENT_TYPES.RULES_UPDATED,
          aggregateType: 'iot_alert_rules',
          aggregateId: rule.id,
          payload: {
            code: rule.code,
            isActive: rule.isActive,
            paramsJson: rule.paramsJson,
            updatedBy: actor.sub,
          } as Prisma.InputJsonValue,
          traceId: traceId ?? null,
          status: OutboxStatus.PENDING,
        },
      });

      return rule;
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: actor.siteId,
      action: 'IOT_RULE_UPDATED',
      entityType: 'iot_alert_rules',
      entityId: updated.code,
      beforeJson: {
        isActive: existing.isActive,
        paramsJson: existing.paramsJson,
        description: existing.description,
      },
      afterJson: {
        isActive: updated.isActive,
        paramsJson: updated.paramsJson,
        description: updated.description,
      },
      ip,
      traceId,
    });

    return updated;
  }
}
