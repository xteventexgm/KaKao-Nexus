import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from './secure-storage';
import { getApiUrlOverride } from './preferences';
import type { HealthReadyResponse } from './types';

const DEFAULT_API_URL =
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  process.env.EXPO_PUBLIC_API_URL ??
  'http://10.0.2.2:4000/api/v1';

const DEFAULT_WS_URL =
  (Constants.expoConfig?.extra?.wsUrl as string | undefined) ??
  process.env.EXPO_PUBLIC_WS_URL ??
  'http://10.0.2.2:4000';

let cachedBaseUrl: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setOnUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

export function setRuntimeApiBaseUrl(url: string | null): void {
  cachedBaseUrl = url ? normalizeApiUrl(url) : null;
}

export function normalizeApiUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_URL;
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
}

export function deriveWsOrigin(apiBaseUrl: string): string {
  const cleaned = apiBaseUrl.trim().replace(/\/+$/, '');
  if (cleaned.endsWith('/api/v1')) {
    return cleaned.slice(0, -'/api/v1'.length);
  }
  return cleaned || DEFAULT_WS_URL;
}

export async function getApiBaseUrl(): Promise<string> {
  if (cachedBaseUrl) return cachedBaseUrl;
  const override = await getApiUrlOverride();
  cachedBaseUrl = override ? normalizeApiUrl(override) : normalizeApiUrl(DEFAULT_API_URL);
  return cachedBaseUrl;
}

export async function getWsOrigin(): Promise<string> {
  const apiBase = await getApiBaseUrl();
  return deriveWsOrigin(apiBase);
}

export function generateUuid(): string {
  try {
    if (typeof Crypto.randomUUID === 'function') {
      return Crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function buildQuery(params?: Record<string, string | number | boolean | null | undefined>): string {
  if (!params) return '';
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

export interface ApiErrorInit {
  status: number;
  message: string;
  trace_id?: string;
  error?: string;
  fallback?: boolean;
  reason?: string;
  circuitState?: string;
  cachedKpis?: unknown;
  raw?: Record<string, unknown>;
}

export class ApiError extends Error {
  status: number;
  trace_id?: string;
  error?: string;
  fallback?: boolean;
  reason?: string;
  circuitState?: string;
  cachedKpis?: unknown;
  raw?: Record<string, unknown>;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.trace_id = init.trace_id;
    this.error = init.error;
    this.fallback = init.fallback;
    this.reason = init.reason;
    this.circuitState = init.circuitState;
    this.cachedKpis = init.cachedKpis;
    this.raw = init.raw;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  auth?: boolean;
  isFormData?: boolean;
  timeoutMs?: number;
  skipRefresh?: boolean;
}

async function performTokenRefresh(baseUrl: string): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) return null;

      const res = await fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Trace-Id': generateUuid(),
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        await clearTokens();
        return null;
      }

      const data = (await res.json()) as { accessToken?: string; refreshToken?: string };
      if (!data.accessToken || !data.refreshToken) {
        await clearTokens();
        return null;
      }

      await saveTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    query,
    headers = {},
    idempotencyKey,
    auth = true,
    isFormData = false,
    timeoutMs = 15000,
    skipRefresh = false,
  } = options;

  const baseUrl = await getApiBaseUrl();
  const url = `${baseUrl}${path}${buildQuery(query)}`;
  const traceId = generateUuid();
  const token = auth ? await getAccessToken() : null;

  const finalHeaders: Record<string, string> = {
    'X-Trace-Id': traceId,
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    ...headers,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: isFormData
        ? (body as FormData)
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new ApiError({
      status: 0,
      message: isAbort
        ? 'Tiempo de espera agotado al conectar con el servidor.'
        : 'No se pudo conectar al servidor. Verifica la URL API o el túnel HTTPS.',
      trace_id: traceId,
    });
  } finally {
    clearTimeout(timer);
  }

  // Single-flight JWT refresh on 401
  if (response.status === 401 && auth && !skipRefresh) {
    const newAccessToken = await performTokenRefresh(baseUrl);
    if (newAccessToken) {
      return apiRequest<T>(path, { ...options, skipRefresh: true });
    }
    onUnauthorizedCallback?.();
  }

  const rawText = await response.text().catch(() => '');
  let parsed: Record<string, unknown> = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = { message: rawText };
    }
  }

  if (!response.ok) {
    const messageValue = parsed.message;
    const message = Array.isArray(messageValue)
      ? messageValue.join(', ')
      : typeof messageValue === 'string'
        ? messageValue
        : `Error HTTP ${response.status}`;

    throw new ApiError({
      status: response.status,
      message,
      trace_id: (parsed.trace_id as string | undefined) ?? response.headers.get('x-trace-id') ?? traceId,
      error: parsed.error as string | undefined,
      fallback: parsed.fallback === true,
      reason: parsed.reason as string | undefined,
      circuitState: parsed.circuitState as string | undefined,
      cachedKpis: parsed.cachedKpis,
      raw: parsed,
    });
  }

  // Detectar replay idempotente cuando el backend responde 200 o header X-Idempotency-Replayed
  if (
    idempotencyKey &&
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    (response.headers.get('x-idempotency-replayed') === 'true' || response.status === 200)
  ) {
    parsed.__idempotencyReplayed = true;
  }

  return parsed as T;
}

export async function testBackendHealth(rawUrl: string): Promise<HealthReadyResponse> {
  const normalized = normalizeApiUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${normalized}/health/ready`, {
      method: 'GET',
      headers: { 'X-Trace-Id': generateUuid() },
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as HealthReadyResponse;
    if (!res.ok) {
      throw new ApiError({
        status: res.status,
        message: `Health check respondió ${res.status}`,
      });
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError({
      status: 0,
      message: 'Sin respuesta de /health/ready. Verifica IP LAN o túnel HTTPS.',
    });
  } finally {
    clearTimeout(timer);
  }
}
