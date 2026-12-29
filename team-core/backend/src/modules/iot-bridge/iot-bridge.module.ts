import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ApprovalsModule } from '../approvals/approvals.module';
import { AiToolsController } from './ai-tools.controller';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { IotBridgeService } from './iot-bridge.service';
import { IotInternalController } from './iot-internal.controller';
import { RealtimeController } from './realtime.controller';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [ApprovalsModule, JwtModule.register({})],
  controllers: [
    IotInternalController,
    AiToolsController,
    DashboardController,
    RealtimeController,
  ],
  providers: [IotBridgeService, DashboardService, RealtimeGateway],
  exports: [IotBridgeService, DashboardService, RealtimeGateway],
})
export class IotBridgeModule {}
