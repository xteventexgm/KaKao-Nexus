import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OutboxStatus } from '@prisma/client';
import { RABBITMQ_EVENT_TYPES } from '@kakao-nexus/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { ExpoPushService } from './expo-push.service';
import { RabbitMqService } from './rabbitmq.service';

export const EVENTS_EXCHANGE = 'kakao.events';

interface PendingOutboxRow {
  id: string;
  event_type: string;
  aggregate_type: string;
  aggregate_id: string;
  site_id: string | null;
  payload: Record<string, unknown>;
  trace_id: string | null;
  attempts: number;
  created_at: Date;
}

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name);
  private timer: NodeJS.Timeout | null = null;
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly rabbitMq: RabbitMqService,
    private readonly expoPush: ExpoPushService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    this.timer = setInterval(() => {
      void this.processPendingBatch().catch((err) => {
        this.logger.debug(`Outbox poll skipped: ${err instanceof Error ? err.message : String(err)}`);
      });
    }, 2000);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async processPendingBatch(limit = 20): Promise<number> {
    if (this.processing) {
      return 0;
    }
    this.processing = true;
    let publishedCount = 0;

    try {
      const channel = await this.rabbitMq.connect();
      await channel.assertExchange(EVENTS_EXCHANGE, 'topic', { durable: true });

      const rows = await this.prisma.$transaction(async (tx) => {
        const pending = await tx.$queryRaw<PendingOutboxRow[]>`
          SELECT id, event_type, aggregate_type, aggregate_id, site_id, payload, trace_id, attempts, created_at
          FROM outbox_events
          WHERE processed_at IS NULL AND status = 'PENDING'
          ORDER BY created_at ASC
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        `;

        for (const row of pending) {
          const envelope = {
            event_id: row.id,
            event_type: row.event_type,
            occurred_at: row.created_at.toISOString(),
            trace_id: row.trace_id ?? row.id,
            site_id: row.site_id ?? undefined,
            aggregate_type: row.aggregate_type,
            aggregate_id: row.aggregate_id,
            payload: row.payload,
          };

          try {
            channel.publish(
              EVENTS_EXCHANGE,
              row.event_type,
              Buffer.from(JSON.stringify(envelope)),
              {
                persistent: true,
                contentType: 'application/json',
                headers: {
                  'x-trace-id': envelope.trace_id,
                  'x-attempts': 0,
                },
              },
            );

            await tx.outboxEvent.update({
              where: { id: row.id },
              data: {
                status: OutboxStatus.PROCESSED,
                processedAt: new Date(),
                attempts: { increment: 1 },
              },
            });
            publishedCount += 1;

            if (
              row.event_type === RABBITMQ_EVENT_TYPES.IOT_QUARANTINE_TRIGGERED ||
              row.event_type === RABBITMQ_EVENT_TYPES.IOT_BIOMETRIC_ALERT
            ) {
              const title =
                row.event_type === RABBITMQ_EVENT_TYPES.IOT_QUARANTINE_TRIGGERED
                  ? 'Cuarentena automática activada'
                  : 'Alerta crítica biométrica (bio-01)';
              void this.expoPush.sendCriticalAlertPush(
                row.site_id,
                title,
                `Evento ${row.event_type} en ${row.aggregate_id}`,
                { event_type: row.event_type, site_id: row.site_id, aggregate_id: row.aggregate_id },
              );
            }
          } catch (pubErr) {
            const nextAttempts = row.attempts + 1;
            await tx.outboxEvent.update({
              where: { id: row.id },
              data: {
                status: nextAttempts >= 3 ? OutboxStatus.DLQ : OutboxStatus.PENDING,
                attempts: nextAttempts,
                lastError: pubErr instanceof Error ? pubErr.message : String(pubErr),
              },
            });
          }
        }

        return pending;
      });

      if (rows.length > 0) {
        this.logger.debug(`Outbox processed ${publishedCount}/${rows.length} events`);
      }
      return publishedCount;
    } finally {
      this.processing = false;
    }
  }
}
