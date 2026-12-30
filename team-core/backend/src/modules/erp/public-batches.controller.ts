import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ErpService } from './erp.service';

@ApiTags('Public Traceability')
@Public()
@Controller('public/batches')
export class PublicBatchesController {
  constructor(private readonly erpService: ErpService) {}

  @Get(':qr')
  @ApiOperation({ summary: 'Certificado QR público de trazabilidad (sin JWT ni datos financieros)' })
  async getPublicBatch(@Param('qr') qr: string) {
    return this.erpService.getPublicBatchByQr(qr);
  }
}
