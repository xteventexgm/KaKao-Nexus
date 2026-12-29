import { Module } from '@nestjs/common';
import { AiProxyController } from './ai-proxy.controller';
import { AiProxyService } from './ai-proxy.service';
import { CircuitBreakerService } from './circuit-breaker.service';

@Module({
  controllers: [AiProxyController],
  providers: [AiProxyService, CircuitBreakerService],
  exports: [AiProxyService, CircuitBreakerService],
})
export class AiProxyModule {}
