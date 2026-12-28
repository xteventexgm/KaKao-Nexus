import { Module } from '@nestjs/common';
import { ApprovalsModule } from '../approvals/approvals.module';
import { AiToolsController } from './ai-tools.controller';
import { IotBridgeService } from './iot-bridge.service';
import { IotInternalController } from './iot-internal.controller';

@Module({
  imports: [ApprovalsModule],
  controllers: [IotInternalController, AiToolsController],
  providers: [IotBridgeService],
  exports: [IotBridgeService],
})
export class IotBridgeModule {}
