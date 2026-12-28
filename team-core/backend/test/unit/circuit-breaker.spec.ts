import { CircuitBreakerService } from '../../src/modules/ai-proxy/circuit-breaker.service';

describe('CircuitBreakerService', () => {
  it('inicia CLOSED, abre tras 3 fallos consecutivos y permite forzar estado', () => {
    const cb = new CircuitBreakerService();
    expect(cb.getState()).toBe('CLOSED');
    expect(cb.canExecute()).toBe(true);

    cb.recordFailure();
    cb.recordFailure();
    expect(cb.getState()).toBe('CLOSED');

    cb.recordFailure();
    expect(cb.getState()).toBe('OPEN');
    expect(cb.canExecute()).toBe(false);

    cb.recordSuccess();
    expect(cb.getState()).toBe('CLOSED');
    expect(cb.canExecute()).toBe(true);

    cb.forceState('OPEN');
    expect(cb.getState()).toBe('OPEN');
    cb.forceState('CLOSED');
    expect(cb.getState()).toBe('CLOSED');
  });
});
