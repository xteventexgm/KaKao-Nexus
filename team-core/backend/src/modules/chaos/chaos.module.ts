import { Module } from '@nestjs/common';
import { AiProxyModule } from '../ai-proxy/ai-proxy.module';
import { ErpModule } from '../erp/erp.module';
import { ChaosController } from './chaos.controller';
import { ChaosService } from './chaos.service';

@Module({
  imports: [ErpModule, AiProxyModule],
  controllers: [ChaosController],
  providers: [ChaosService],
})
export class ChaosModule {}
