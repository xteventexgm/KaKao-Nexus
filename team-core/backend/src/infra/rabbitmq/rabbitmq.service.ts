import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as amqp from 'amqplib';
import { EnvService } from '../../config/env.service';

@Injectable()
export class RabbitMqService implements OnModuleDestroy {
  private readonly logger = new Logger(RabbitMqService.name);
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.ConfirmChannel | null = null;

  constructor(private readonly env: EnvService) {}

  async connect(): Promise<amqp.ConfirmChannel> {
    if (this.channel) {
      return this.channel;
    }
    this.connection = await amqp.connect(this.env.rabbitmqUrl, { timeout: 3000 });
    this.connection.on('error', (err) => {
      this.logger.warn(`RabbitMQ connection error: ${err.message}`);
      this.channel = null;
      this.connection = null;
    });
    this.connection.on('close', () => {
      this.channel = null;
      this.connection = null;
    });
    this.channel = await this.connection.createConfirmChannel();
    return this.channel;
  }

  async checkHealth(): Promise<{ status: 'up' | 'down'; error?: string }> {
    try {
      await this.connect();
      return { status: 'up' };
    } catch (error) {
      return {
        status: 'down',
        error: error instanceof Error ? error.message : 'RabbitMQ unreachable',
      };
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }
}
