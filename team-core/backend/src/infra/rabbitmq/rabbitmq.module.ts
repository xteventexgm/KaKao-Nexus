import { Global, Module } from '@nestjs/common';
import { ExpoPushService } from './expo-push.service';
import { InvoiceConsumer } from './invoice.consumer';
import { OutboxWorker } from './outbox.worker';
import { RabbitMqService } from './rabbitmq.service';

@Global()
@Module({
  providers: [RabbitMqService, ExpoPushService, OutboxWorker, InvoiceConsumer],
  exports: [RabbitMqService, ExpoPushService, OutboxWorker, InvoiceConsumer],
})
export class RabbitMqModule {}
