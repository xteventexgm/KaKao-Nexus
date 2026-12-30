import { Body, Controller, Get, Headers, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import {
  CreateAdjustmentDto,
  CreateBatchDto,
  CreateProductDto,
  CreateSaleDto,
  RequestReleaseDto,
} from './dto/erp.dto';
import { ErpService } from './erp.service';

@ApiTags('ERP Multi-Sede')
@ApiBearerAuth()
@Controller('erp')
export class ErpController {
  constructor(private readonly erpService: ErpService) {}

  @Get('products')
  @ApiOperation({ summary: 'Listar catálogo de productos de cacao fino' })
  async listProducts() {
    return this.erpService.listProducts();
  }

  @Post('products')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE)
  @ApiOperation({ summary: 'Crear producto' })
  async createProduct(@Body() dto: CreateProductDto) {
    return this.erpService.createProduct(dto);
  }

  @Get('batches')
  @ApiOperation({ summary: 'Listar lotes con stock por bóveda' })
  async listBatches(@CurrentUser() user: AuthUser) {
    return this.erpService.listBatches(user);
  }

  @Post('batches')
  @Roles(Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.GERENTE_SEDE, Role.OPERADOR_BODEGA)
  @ApiOperation({ summary: 'Registrar nuevo lote con código QR' })
  async createBatch(@Body() dto: CreateBatchDto) {
    return this.erpService.createBatch(dto);
  }

  @Get('batches/:qr')
  @ApiOperation({ summary: 'Certificado QR de trazabilidad Finca-a-Barra (filtrado por sede)' })
  async getBatchByQr(@Param('qr') qr: string, @CurrentUser() user: AuthUser) {
    return this.erpService.getBatchByQr(qr, user);
  }

  @Post('batches/:qr/request-release')
  @Roles(Role.OPERADOR_BODEGA, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Solicitar aprobación SoD para liberar un lote en CUARENTENA_CALIDAD (H-06)' })
  async requestRelease(
    @Param('qr') qr: string,
    @Body() dto: RequestReleaseDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.erpService.requestQuarantineRelease(qr, dto.reason, actor, req.ip, req.traceId);
  }

  @Post('sales')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN)
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'Clave obligatoria de idempotencia' })
  @ApiOperation({ summary: 'Registrar venta transaccional (FOR UPDATE + Idempotency-Key + Outbox)' })
  async createSale(
    @Body() dto: CreateSaleDto,
    @CurrentUser() actor: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: Request & { traceId?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.erpService.createSale(dto, actor, idempotencyKey, req.ip, req.traceId);
    res.status(result.replayed ? 200 : result.statusCode);
    res.setHeader('X-Idempotency-Replayed', String(result.replayed));
    return result.body;
  }

  @Post('inventory/adjustments')
  @Roles(Role.OPERADOR_BODEGA, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Ajuste/merma de inventario (> 5% genera solicitud de aprobación SoD)' })
  async createAdjustment(
    @Body() dto: CreateAdjustmentDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.erpService.createAdjustment(dto, actor, req.ip, req.traceId);
  }

  @Get('kardex')
  @ApiOperation({ summary: 'Consultar kardex inmutable de movimientos de inventario (filtrado por sede)' })
  async getKardex(
    @CurrentUser() user: AuthUser,
    @Query('warehouse_id') warehouseId?: string,
    @Query('batch_id') batchId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.erpService.getKardex(
      user,
      warehouseId,
      batchId,
      limit ? Number(limit) : undefined,
      offset ? Number(offset) : undefined,
    );
  }

  @Get('sales')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN, Role.AUDITOR)
  @ApiOperation({ summary: 'Listar órdenes de venta filtradas por sede' })
  async listSales(@CurrentUser() user: AuthUser) {
    return this.erpService.listSales(user);
  }

  @Get('invoices')
  @Roles(Role.VENDEDOR_CRM, Role.GERENTE_SEDE, Role.GERENTE_GENERAL, Role.SUPER_ADMIN, Role.AUDITOR)
  @ApiOperation({ summary: 'Listar facturas simuladas filtradas por sede' })
  async listInvoices(@CurrentUser() user: AuthUser) {
    return this.erpService.listInvoices(user);
  }
}
