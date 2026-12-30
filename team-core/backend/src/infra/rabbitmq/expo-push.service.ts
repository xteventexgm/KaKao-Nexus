import { Injectable, Logger } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

@Injectable()
export class ExpoPushService {
  private readonly logger = new Logger(ExpoPushService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Despacho best-effort (no bloqueante, timeout 3 s) hacia Expo Push Service.
   * Nunca lanza errores hacia el OutboxWorker.
   */
  async sendCriticalAlertPush(
    siteId: string | null | undefined,
    title: string,
    body: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    try {
      const tokens = await this.prisma.userPushToken.findMany({
        where: {
          user: {
            isActive: true,
            OR: [
              { role: { in: [Role.SUPER_ADMIN, Role.GERENTE_GENERAL, Role.AUDITOR] } },
              ...(siteId ? [{ siteId }] : []),
            ],
          },
        },
        select: { expoPushToken: true },
        take: 100,
      });

      if (tokens.length === 0) {
        return;
      }

      const messages = tokens.map((t) => ({
        to: t.expoPushToken,
        sound: 'default',
        priority: 'high',
        title,
        body,
        data,
      }));

      await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(3000),
      });
    } catch (err) {
      this.logger.debug(
        `ExpoPush omitido (sin red o timeout): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
