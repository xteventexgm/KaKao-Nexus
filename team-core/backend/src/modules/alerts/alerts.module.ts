import { Module } from '@nestjs/common';
import { IotBridgeModule } from '../iot-bridge/iot-bridge.module';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';

@Module({
  imports: [IotBridgeModule],
  controllers: [AlertsController],
  providers: [AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
