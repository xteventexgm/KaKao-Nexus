import {
  ApiError,
  apiRequest,
  buildQuery,
  deriveWsOrigin,
  normalizeApiUrl,
  setRuntimeApiBaseUrl,
} from '@/lib/api/client';
import { alertsApi, authApi, erpApi } from '@/lib/api/endpoints';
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

  it('calls new PR #6 endpoints (alerts, public QR, quarantine release, push token)', async () => {
    await secureStorage.saveTokens({ accessToken: 'tok-xyz', refreshToken: 'ref-xyz' });
    const fetchMock = jest.fn().mockImplementation(async () => ({
      ok: true,
      status: 200,
      headers: new Map(),
      text: async () => JSON.stringify({ items: [], total: 0, limit: 50, offset: 0 }),
    }));
    global.fetch = fetchMock as unknown as typeof fetch;

    await alertsApi.list({ site_id: 'SEDE-MCH', limit: 50 });
    expect(fetchMock.mock.calls[0][0]).toContain('/alerts?site_id=SEDE-MCH&limit=50');

    await alertsApi.acknowledge('alt-99');
    expect(fetchMock.mock.calls[1][0]).toContain('/alerts/alt-99/acknowledge');
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');

    await erpApi.getPublicBatchByQr('QR-MCH-WEB-001');
    expect(fetchMock.mock.calls[2][0]).toContain('/public/batches/QR-MCH-WEB-001');
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBeUndefined();

    await erpApi.requestQuarantineRelease('QR-MCH-QUAR-001', 'Estabilizado');
    expect(fetchMock.mock.calls[3][0]).toContain('/erp/batches/QR-MCH-QUAR-001/request-release');
    expect(fetchMock.mock.calls[3][1].method).toBe('POST');

    await authApi.registerPushToken('ExponentPushToken[abc123456789]', 'android');
    expect(fetchMock.mock.calls[4][0]).toContain('/users/me/push-token');
    expect(fetchMock.mock.calls[4][1].method).toBe('POST');

    await authApi.unregisterPushToken('ExponentPushToken[abc123456789]');
    expect(fetchMock.mock.calls[5][1].method).toBe('DELETE');
  });
});
