import { createHash } from 'crypto';
import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';

export interface IdempotencyResult<T> {
  replayed: boolean;
  statusCode: number;
  body: T;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) {
        sorted[key] = canonicalize(entry);
      }
    }
    return sorted;
  }
  return value;
}

@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  computeHash(payload: unknown): string {
    return createHash('sha256')
      .update(JSON.stringify(canonicalize(payload)))
      .digest('hex');
  }

  async execute<T>(
    rawKey: string | undefined,
    endpoint: string,
    payload: unknown,
    operation: (tx: Prisma.TransactionClient, requestHash: string) => Promise<{ statusCode: number; body: T }>,
  ): Promise<IdempotencyResult<T>> {
    const key = rawKey?.trim();
    if (!key) {
      throw new BadRequestException('Header Idempotency-Key es obligatorio');
    }

    const requestHash = this.computeHash(payload);
    const lockKey = `idemp:${endpoint}:${key}`;
    let lockAcquired = false;

    try {
      if (this.redis.client.status === 'wait') {
        await this.redis.client.connect();
      }
      const res = await this.redis.client.set(lockKey, '1', 'EX', 30, 'NX');
      lockAcquired = res === 'OK';
    } catch (err) {
      this.logger.debug(`Redis lock no disponible, continuando con constraint BD: ${String(err)}`);
    }

    try {
      const existing = await this.prisma.idempotencyKey.findUnique({
        where: { key_endpoint: { key, endpoint } },
      });

      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new ConflictException(
            'Idempotency-Key ya utilizada previamente con un payload distinto',
          );
        }
        return {
          replayed: true,
          statusCode: existing.statusCode,
          body: existing.responseBody as T,
        };
      }

      if (!lockAcquired) {
        // Si otra petición concurrente tiene el lock en Redis, esperamos brevemente y re-consultamos
        await new Promise((r) => setTimeout(r, 150));
        const retry = await this.prisma.idempotencyKey.findUnique({
          where: { key_endpoint: { key, endpoint } },
        });
        if (retry) {
          if (retry.requestHash !== requestHash) {
            throw new ConflictException('Idempotency-Key ya utilizada con un payload distinto');
          }
          return {
            replayed: true,
            statusCode: retry.statusCode,
            body: retry.responseBody as T,
          };
        }
      }

      try {
        const result = await this.prisma.$transaction(
          async (tx) => {
            const out = await operation(tx, requestHash);
            await tx.idempotencyKey.create({
              data: {
                key,
                endpoint,
                requestHash,
                statusCode: out.statusCode,
                responseBody: out.body as unknown as Prisma.InputJsonValue,
              },
            });
            return out;
          },
          { timeout: 15_000 },
        );

        return {
          replayed: false,
          statusCode: result.statusCode,
          body: result.body,
        };
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          const replay = await this.prisma.idempotencyKey.findUnique({
            where: { key_endpoint: { key, endpoint } },
          });
          if (replay) {
            if (replay.requestHash !== requestHash) {
              throw new ConflictException('Idempotency-Key ya utilizada con un payload distinto');
            }
            return {
              replayed: true,
              statusCode: replay.statusCode,
              body: replay.responseBody as T,
            };
          }
        }
        throw err;
      }
    } finally {
      if (lockAcquired) {
        await this.redis.client.del(lockKey).catch(() => undefined);
      }
    }
  }
}
