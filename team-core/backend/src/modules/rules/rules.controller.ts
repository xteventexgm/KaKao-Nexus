import { Body, Controller, Get, Param, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { UpdateRuleDto } from './dto/update-rule.dto';
import { RulesService } from './rules.service';

@ApiTags('Dynamic IoT Rules')
@ApiBearerAuth()
@Controller('rules')
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.AUDITOR)
  @ApiOperation({ summary: 'Listar reglas dinámicas IoT (R-CLIM-01..R-OPS-04)' })
  async findAll() {
    return this.rulesService.findAll();
  }

  @Patch(':code')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL)
  @ApiOperation({ summary: 'Actualizar umbral o estado de una regla dinámica en vivo (sin reiniciar)' })
  async update(
    @Param('code') code: string,
    @Body() dto: UpdateRuleDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.rulesService.updateByCode(code, dto, actor, req.ip, req.traceId);
  }
}
