import { Injectable } from '@nestjs/common';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

@Injectable()
export class CircuitBreakerService {
  private state: CircuitState = 'CLOSED';
  private consecutiveFailures = 0;
  private openedAt = 0;
  private readonly failureThreshold = 3;
  private readonly cooldownMs = 30_000;

  getState(): CircuitState {
    if (this.state === 'OPEN' && Date.now() - this.openedAt >= this.cooldownMs) {
      this.state = 'HALF_OPEN';
    }
    return this.state;
  }

  canExecute(): boolean {
    return this.getState() !== 'OPEN';
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.state = 'CLOSED';
    this.openedAt = 0;
  }

  recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold || this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.openedAt = Date.now();
    }
  }

  forceState(target: CircuitState): CircuitState {
    this.state = target;
    this.consecutiveFailures = target === 'OPEN' ? this.failureThreshold : 0;
    this.openedAt = target === 'OPEN' ? Date.now() : 0;
    return this.state;
  }
}
