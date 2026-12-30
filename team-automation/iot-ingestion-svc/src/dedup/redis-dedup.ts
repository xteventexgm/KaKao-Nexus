import { Redis } from 'ioredis';

export interface IDeduplicator {
  /** Retorna true si el message_id es NUEVO (adquirido), false si es DUPLICADO. */
  acquire(messageId: string): Promise<boolean>;
  checkHealth(): Promise<boolean>;
  close(): Promise<void>;
}

export class RedisDeduplicator implements IDeduplicator {
  private readonly redis: Redis;
  private readonly fallbackSeen = new Map<string, number>();

  constructor(
    redisUrl: string,
    private readonly ttlSeconds: number,
  ) {
    this.redis = new Redis(redisUrl, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 4000,
    });
    this.redis.on('error', () => {
      // Manejado de forma resiliente con fallback en memoria
    });
  }

  async acquire(messageId: string): Promise<boolean> {
    const key = `iot:dedup:msg:${messageId}`;
    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }
      const res = await this.redis.set(key, '1', 'EX', this.ttlSeconds, 'NX');
      return res === 'OK';
    } catch {
      // Fallback local en memoria si Redis sufre un microcorte
      const now = Date.now();
      for (const [k, exp] of this.fallbackSeen.entries()) {
        if (exp <= now) this.fallbackSeen.delete(k);
      }
      if (this.fallbackSeen.has(key)) {
        return false;
      }
      this.fallbackSeen.set(key, now + this.ttlSeconds * 1000);
      return true;
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      if (this.redis.status === 'wait') {
        await this.redis.connect();
      }
      const pong = await this.redis.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.redis.quit().catch(() => {
      this.redis.disconnect();
    });
  }
}
