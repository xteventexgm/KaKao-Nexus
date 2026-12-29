import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditService } from './audit.service';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('logs')
  @Roles(Role.AUDITOR, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Consultar bitácora inmutable de auditoría (append-only)' })
  async getLogs(
    @Query('site_id') siteId?: string,
    @Query('action') action?: string,
    @Query('entity_type') entityType?: string,
    @Query('trace_id') traceId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.auditService.findAll({
      siteId,
      action,
      entityType,
      traceId,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }
}
