import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RabbitMqService } from '../../infra/rabbitmq/rabbitmq.service';
import { RedisService } from '../../infra/redis/redis.service';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly rabbitMq: RabbitMqService,
  ) {}

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe (proceso activo)' })
  getLive() {
    return {
      status: 'ok',
      service: 'kakao-nexus-backend',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe (PostgreSQL, Redis y RabbitMQ)' })
  async getReady() {
    const [postgres, redis, rabbitmq] = await Promise.all([
      this.prisma.checkHealth(),
      this.redis.checkHealth(),
      this.rabbitMq.checkHealth(),
    ]);

    const allUp = postgres.status === 'up' && redis.status === 'up' && rabbitmq.status === 'up';
    const body = {
      status: allUp ? 'ready' : 'degraded',
      checks: { postgres, redis, rabbitmq },
      timestamp: new Date().toISOString(),
    };

    if (!allUp) {
      throw new ServiceUnavailableException(body);
    }
    return body;
  }
}
