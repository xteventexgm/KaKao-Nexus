import { Module } from '@nestjs/common';
import { ErpController } from './erp.controller';
import { ErpService } from './erp.service';
import { PublicBatchesController } from './public-batches.controller';

@Module({
  controllers: [ErpController, PublicBatchesController],
  providers: [ErpService],
  exports: [ErpService],
})
export class ErpModule {}
