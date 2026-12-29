import {
  ApiError,
  apiRequest,
  buildQuery,
  deriveWsOrigin,
  normalizeApiUrl,
  setRuntimeApiBaseUrl,
} from '@/lib/api/client';
import * as secureStorage from '@/lib/api/secure-storage';

const originalFetch = global.fetch;

describe('API client utilities and resilience', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await secureStorage.clearTokens();
    setRuntimeApiBaseUrl('http://localhost:4000/api/v1');
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('normalizes API URL and derives WS origin cleanly', () => {
    expect(normalizeApiUrl('https://demo.trycloudflare.com/')).toBe(
      'https://demo.trycloudflare.com/api/v1',
    );
    expect(normalizeApiUrl('http://192.168.1.50:4000/api/v1')).toBe(
      'http://192.168.1.50:4000/api/v1',
    );
    expect(deriveWsOrigin('https://demo.trycloudflare.com/api/v1')).toBe(
      'https://demo.trycloudflare.com',
    );
  });

  it('builds snake_case query strings omitting empty values', () => {
    expect(
      buildQuery({
        site_id: 'SEDE-MCH',
        status: '',
        warehouse_id: null,
        batch_id: undefined,
        limit: 25,
      }),
    ).toBe('?site_id=SEDE-MCH&limit=25');
  });

  it('sends Authorization, X-Trace-Id, and Idempotency-Key headers', async () => {
    await secureStorage.saveTokens({ accessToken: 'tok-123', refreshToken: 'ref-123' });

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      headers: new Map([['x-idempotency-replayed', 'false']]),
      text: async () => JSON.stringify({ orderNumber: 'VTA-2027-001' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await apiRequest<{ orderNumber: string }>('/erp/sales', {
      method: 'POST',
      body: { siteId: 'SEDE-MCH' },
      idempotencyKey: 'idem-abc',
    });

    expect(res.orderNumber).toBe('VTA-2027-001');
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer tok-123');
    expect(init.headers['Idempotency-Key']).toBe('idem-abc');
    expect(init.headers['X-Trace-Id']).toBeTruthy();
  });

  it('preserves structured 503 AI fallback payload', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      headers: new Map(),
      text: async () =>
        JSON.stringify({
          statusCode: 503,
          fallback: true,
          reason: 'CIRCUIT_OPEN',
          circuitState: 'OPEN',
          message: 'Asistente IA no disponible.',
          cachedKpis: { scope: 'GLOBAL', kpis: [] },
          trace_id: 'trace-503',
        }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(apiRequest('/ai/chat', { method: 'POST', body: { question: 'Hola' } })).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
      fallback: true,
      reason: 'CIRCUIT_OPEN',
      circuitState: 'OPEN',
      trace_id: 'trace-503',
    });
  });

  it('refreshes JWT once on 401 and retries original request', async () => {
    await secureStorage.saveTokens({ accessToken: 'expired', refreshToken: 'valid-refresh' });

    const fetchMock = jest
      .fn()
      // 1st call returns 401
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        headers: new Map(),
        text: async () => JSON.stringify({ message: 'Unauthorized' }),
      })
      // 2nd call is /auth/refresh
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ accessToken: 'fresh-access', refreshToken: 'fresh-refresh' }),
      })
      // 3rd call retries /users/me with fresh token
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Map(),
        text: async () => JSON.stringify({ email: 'gerencia@aureakakao.ec' }),
      });

    global.fetch = fetchMock as unknown as typeof fetch;

    const profile = await apiRequest<{ email: string }>('/users/me');
    expect(profile.email).toBe('gerencia@aureakakao.ec');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await secureStorage.getAccessToken()).toBe('fresh-access');
    expect(ApiError).toBeDefined();
  });
});
