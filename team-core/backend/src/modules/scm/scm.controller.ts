import { Body, Controller, Get, Headers, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CreatePurchaseOrderDto, CreateReceptionDto, CreateSupplierDto } from './dto/scm.dto';
import { ScmService } from './scm.service';

@ApiTags('SCM (Supply Chain)')
@ApiBearerAuth()
@Controller('scm')
@Roles(Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN, Role.OPERADOR_BODEGA, Role.AUDITOR)
export class ScmController {
  constructor(private readonly scmService: ScmService) {}

  @Get('suppliers')
  @ApiOperation({ summary: 'Listar proveedores activos' })
  async listSuppliers() {
    return this.scmService.listSuppliers();
  }

  @Post('suppliers')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE)
  @ApiOperation({ summary: 'Registrar proveedor' })
  async createSupplier(@Body() dto: CreateSupplierDto) {
    return this.scmService.createSupplier(dto);
  }

  @Get('purchase-orders')
  @ApiOperation({ summary: 'Listar órdenes de compra (OC) filtradas por sede' })
  async listPurchaseOrders(@CurrentUser() user: AuthUser) {
    return this.scmService.listPurchaseOrders(user);
  }

  @Post('purchase-orders')
  @Roles(Role.GERENTE_SEDE, Role.GERENTE_GENERAL)
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Clave obligatoria de idempotencia' })
  @ApiOperation({ summary: 'Crear OC (> USD 2,000 nace en PENDIENTE_APROBACION con ApprovalRequest SoD)' })
  async createPurchaseOrder(
    @Body() dto: CreatePurchaseOrderDto,
    @CurrentUser() actor: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: Request & { traceId?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.scmService.createPurchaseOrder(dto, actor, idempotencyKey, req.ip, req.traceId);
    res.status(result.replayed ? 200 : result.statusCode);
    res.setHeader('X-Idempotency-Replayed', String(result.replayed));
    return result.body;
  }

  @Post('receptions')
  @Roles(Role.OPERADOR_BODEGA, Role.GERENTE_SEDE, Role.GERENTE_GENERAL)
  @ApiOperation({ summary: 'Registrar recepción física de OC con foto evidencia SHA-256, stock y OTIF' })
  async createReception(
    @Body() dto: CreateReceptionDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.scmService.createReception(dto, actor, req.ip, req.traceId);
  }

  @Get('reorder-suggestions')
  @ApiOperation({ summary: 'Listar sugerencias automáticas de reposición (IoT / SCM)' })
  async listReorderSuggestions(@CurrentUser() user: AuthUser) {
    return this.scmService.listReorderSuggestions(user);
  }
}
