import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { CreateBatchDto, CreateProductDto } from './dto/erp.dto';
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
  @ApiOperation({ summary: 'Certificado QR de trazabilidad Finca-a-Barra (incluye historial térmico si existe iot.telemetry_climate)' })
  async getBatchByQr(@Param('qr') qr: string) {
    return this.erpService.getBatchByQr(qr);
  }

  @Get('kardex')
  @ApiOperation({ summary: 'Consultar kardex inmutable de movimientos de inventario' })
  async getKardex(
    @Query('warehouse_id') warehouseId?: string,
    @Query('batch_id') batchId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.erpService.getKardex(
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
