import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface AuditRecordInput {
  actorId?: string | null;
  role?: string | null;
  siteId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: Record<string, unknown> | null;
  afterJson?: Record<string, unknown> | null;
  ip?: string | null;
  traceId?: string | null;
}

export interface AuditQueryFilters {
  siteId?: string;
  action?: string;
  entityType?: string;
  traceId?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditRecordInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        role: input.role ?? null,
        siteId: input.siteId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        beforeJson: (input.beforeJson ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        afterJson: (input.afterJson ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        ip: input.ip ?? null,
        traceId: input.traceId ?? null,
      },
    });
  }

  async findAll(filters: AuditQueryFilters) {
    const take = Math.min(Math.max(filters.limit ?? 50, 1), 200);
    const skip = Math.max(filters.offset ?? 0, 0);

    const where: Prisma.AuditLogWhereInput = {
      ...(filters.siteId ? { siteId: filters.siteId } : {}),
      ...(filters.action ? { action: filters.action } : {}),
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
      ...(filters.traceId ? { traceId: filters.traceId } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        skip,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, total, limit: take, offset: skip };
  }
}
