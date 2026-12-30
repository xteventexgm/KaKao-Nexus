import amqp, { type Channel, type ChannelModel } from 'amqplib';
import { RABBITMQ_EVENT_TYPES, RabbitMqEnvelopeSchema } from '@kakao-nexus/contracts';
import { emitIotLog } from '../instrumentation.js';
import type { DynamicRuleEngine } from '../rules/rule-engine.js';

const EXCHANGE_NAME = 'kakao.events';
const QUEUE_NAME = 'iot.ingestion.rules.queue';

export class RabbitMqRulesSubscriber {
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private closing = false;
  private connected = false;

  constructor(
    private readonly rabbitmqUrl: string,
    private readonly ruleEngine: DynamicRuleEngine,
  ) {}

  isConnected(): boolean {
    return this.connected;
  }

  async start(): Promise<void> {
    this.closing = false;
    await this.connect();
  }

  private async connect(): Promise<void> {
    if (this.closing) return;

    try {
      const conn = await amqp.connect(this.rabbitmqUrl);
      const ch = await conn.createChannel();
      await ch.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
      await ch.assertQueue(QUEUE_NAME, { durable: true });
      await ch.bindQueue(QUEUE_NAME, EXCHANGE_NAME, RABBITMQ_EVENT_TYPES.RULES_UPDATED);

      this.connection = conn;
      this.channel = ch;
      this.connected = true;

      emitIotLog('INFO', `Suscrito a RabbitMQ ${EXCHANGE_NAME}/${RABBITMQ_EVENT_TYPES.RULES_UPDATED} (recarga en caliente)`);

      await ch.consume(QUEUE_NAME, (msg) => {
        if (!msg) return;
        try {
          const parsed = JSON.parse(msg.content.toString('utf8')) as unknown;
          const envelope = RabbitMqEnvelopeSchema.safeParse(parsed);
          const payload = envelope.success
            ? envelope.data.payload
            : (parsed as Record<string, unknown>);

          const code = typeof payload.code === 'string' ? payload.code : undefined;
          if (code) {
            this.ruleEngine.applyHotUpdate({
              code,
              isActive: typeof payload.isActive === 'boolean' ? payload.isActive : undefined,
              paramsJson:
                typeof payload.paramsJson === 'object' && payload.paramsJson !== null
                  ? (payload.paramsJson as Record<string, unknown>)
                  : undefined,
            });
          }
          ch.ack(msg);
        } catch (err) {
          emitIotLog('WARN', `Error procesando evento rules.updated: ${(err as Error).message}`);
          ch.nack(msg, false, false);
        }
      });

      conn.on('error', () => {
        this.connected = false;
      });
      conn.on('close', () => {
        this.connected = false;
        this.connection = null;
        this.channel = null;
        this.scheduleReconnect();
      });
    } catch (err) {
      this.connected = false;
      emitIotLog('WARN', `RabbitMQ no disponible aun (${(err as Error).message}); reintentando en 5 s`);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.closing || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, 5000);
    this.reconnectTimer.unref();
  }

  async close(): Promise<void> {
    this.closing = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
    this.channel = null;
    this.connection = null;
    this.connected = false;
  }
}
