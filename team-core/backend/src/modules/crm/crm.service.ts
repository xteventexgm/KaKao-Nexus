import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CustomerSegment } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser, GLOBAL_SCOPE_ROLES } from '../../common/types/auth-user.interface';
import {
  CreateCustomerDto,
  CreateLeadDto,
  CreateOpportunityDto,
  UpdateOpportunityDto,
} from './dto/crm.dto';

@Injectable()
export class CrmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private siteWhere(user: AuthUser) {
    return GLOBAL_SCOPE_ROLES.has(user.role) ? {} : { siteId: user.siteId ?? '__none__' };
  }

  async listCustomers(user: AuthUser) {
    return this.prisma.customer.findMany({
      where: this.siteWhere(user),
      orderBy: { name: 'asc' },
    });
  }

  async createCustomer(dto: CreateCustomerDto, actor: AuthUser, ip?: string, traceId?: string) {
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && dto.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${dto.siteId}`);
    }
    const customer = await this.prisma.customer.create({
      data: {
        siteId: dto.siteId,
        code: dto.code,
        name: dto.name,
        taxId: dto.taxId ?? null,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        customerType: dto.customerType,
        segment: dto.segment ?? CustomerSegment.PLATA,
      },
    });
    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: customer.siteId,
      action: 'CRM_CUSTOMER_CREATED',
      entityType: 'customers',
      entityId: customer.id,
      afterJson: { code: customer.code, name: customer.name },
      ip,
      traceId,
    });
    return customer;
  }

  async getCustomer360(customerId: string, user: AuthUser) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        opportunities: { orderBy: { createdAt: 'desc' } },
        interactions: { orderBy: { createdAt: 'desc' }, take: 50 },
        salesOrders: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          include: { invoice: true },
        },
      },
    });
    if (!customer) {
      throw new NotFoundException(`Cliente ${customerId} no encontrado`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(user.role) && customer.siteId !== user.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${customer.siteId}`);
    }

    const documents = await this.prisma.document.findMany({
      where: { entityType: 'customers', entityId: customer.id },
      orderBy: { createdAt: 'desc' },
    });

    return {
      ...customer,
      documents,
    };
  }

  async listLeads(user: AuthUser) {
    return this.prisma.lead.findMany({
      where: this.siteWhere(user),
      orderBy: { createdAt: 'desc' },
    });
  }

  async createLead(dto: CreateLeadDto, actor: AuthUser) {
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && dto.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${dto.siteId}`);
    }
    return this.prisma.lead.create({ data: dto });
  }

  async listOpportunities(user: AuthUser) {
    return this.prisma.opportunity.findMany({
      where: GLOBAL_SCOPE_ROLES.has(user.role)
        ? {}
        : { customer: { siteId: user.siteId ?? '__none__' } },
      include: { customer: { select: { id: true, code: true, name: true, siteId: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOpportunity(dto: CreateOpportunityDto, actor: AuthUser) {
    const customer = await this.prisma.customer.findUnique({ where: { id: dto.customerId } });
    if (!customer) {
      throw new NotFoundException(`Cliente ${dto.customerId} no encontrado`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && customer.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${customer.siteId}`);
    }
    return this.prisma.opportunity.create({
      data: {
        customerId: dto.customerId,
        title: dto.title,
        stage: dto.stage,
        expectedValueUsd: dto.expectedValueUsd,
        probabilityPct: dto.probabilityPct ?? 20,
        expectedCloseDate: dto.expectedCloseDate ? new Date(dto.expectedCloseDate) : null,
      },
    });
  }

  async updateOpportunity(
    id: string,
    dto: UpdateOpportunityDto,
    actor: AuthUser,
    ip?: string,
    traceId?: string,
  ) {
    const existing = await this.prisma.opportunity.findUnique({
      where: { id },
      include: { customer: { select: { siteId: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Oportunidad ${id} no encontrada`);
    }
    if (!GLOBAL_SCOPE_ROLES.has(actor.role) && existing.customer.siteId !== actor.siteId) {
      throw new ForbiddenException(`Acceso cross-sede denegado a ${existing.customer.siteId}`);
    }

    const updated = await this.prisma.opportunity.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
        ...(dto.expectedValueUsd !== undefined ? { expectedValueUsd: dto.expectedValueUsd } : {}),
        ...(dto.probabilityPct !== undefined ? { probabilityPct: dto.probabilityPct } : {}),
        ...(dto.expectedCloseDate !== undefined
          ? { expectedCloseDate: new Date(dto.expectedCloseDate) }
          : {}),
      },
    });

    await this.auditService.record({
      actorId: actor.sub,
      role: actor.role,
      siteId: existing.customer.siteId,
      action: 'CRM_OPPORTUNITY_UPDATED',
      entityType: 'opportunities',
      entityId: id,
      beforeJson: {
        stage: existing.stage,
        probabilityPct: existing.probabilityPct,
        expectedValueUsd: Number(existing.expectedValueUsd),
      },
      afterJson: {
        stage: updated.stage,
        probabilityPct: updated.probabilityPct,
        expectedValueUsd: Number(updated.expectedValueUsd),
      },
      ip,
      traceId,
    });

    return updated;
  }

  async getAlerts(user: AuthUser) {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return this.prisma.customer.findMany({
      where: {
        ...this.siteWhere(user),
        isActive: true,
        OR: [
          { segment: CustomerSegment.RIESGO },
          { lastOrderAt: null },
          { lastOrderAt: { lt: cutoff } },
        ],
      },
      orderBy: { segment: 'asc' },
    });
  }
}
