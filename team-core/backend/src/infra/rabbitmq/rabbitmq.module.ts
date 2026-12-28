import { Global, Module } from '@nestjs/common';
import { InvoiceConsumer } from './invoice.consumer';
import { OutboxWorker } from './outbox.worker';
import { RabbitMqService } from './rabbitmq.service';

@Global()
@Module({
  providers: [RabbitMqService, OutboxWorker, InvoiceConsumer],
  exports: [RabbitMqService, OutboxWorker, InvoiceConsumer],
})
export class RabbitMqModule {}
