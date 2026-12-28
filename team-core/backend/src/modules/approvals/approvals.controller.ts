import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApprovalStatus, Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { DecideApprovalDto } from './dto/decide-approval.dto';
import { ApprovalsService } from './approvals.service';

@ApiTags('Approvals & SoD')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.AUDITOR)
  @ApiOperation({ summary: 'Listar bandeja de aprobaciones críticas (filtrada por sede)' })
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: ApprovalStatus,
  ) {
    return this.approvalsService.findAll(user, status);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.AUDITOR)
  @ApiOperation({ summary: 'Obtener detalle de una solicitud de aprobación (por ID o código APR-*)' })
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.approvalsService.findOne(id, user);
  }

  @Post(':id/decide')
  @Roles(Role.GERENTE_GENERAL, Role.GERENTE_SEDE)
  @ApiOperation({ summary: 'Aprobar o rechazar solicitud crítica aplicando SoD estricta (creador ≠ aprobador)' })
  async decide(
    @Param('id') id: string,
    @Body() dto: DecideApprovalDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.approvalsService.decide(id, dto, actor, req.ip, req.traceId);
  }
}
