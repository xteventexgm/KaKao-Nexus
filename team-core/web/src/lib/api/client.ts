export class ApiError extends Error {
  statusCode: number;
  error: string;
  path?: string;
  trace_id?: string;
  timestamp?: string;
  fallback?: boolean;
  reason?: string;
  circuitState?: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  cachedKpis?: unknown;
  raw?: Record<string, unknown>;

  constructor(statusCode: number, payload: Record<string, unknown>) {
    const rawMsg = payload.message;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join(' · ')
      : typeof rawMsg === 'string'
        ? rawMsg
        : `Error HTTP ${statusCode}`;
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = typeof payload.error === 'string' ? payload.error : `HTTP_${statusCode}`;
    this.path = typeof payload.path === 'string' ? payload.path : undefined;
    this.trace_id = typeof payload.trace_id === 'string' ? payload.trace_id : undefined;
    this.timestamp = typeof payload.timestamp === 'string' ? payload.timestamp : undefined;
    this.fallback = payload.fallback === true;
    this.reason = typeof payload.reason === 'string' ? payload.reason : undefined;
    if (
      payload.circuitState === 'CLOSED' ||
      payload.circuitState === 'OPEN' ||
      payload.circuitState === 'HALF_OPEN'
    ) {
      this.circuitState = payload.circuitState;
    }
    this.cachedKpis = payload.cachedKpis;
    this.raw = payload;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
  token?: string | null;
  idempotencyKey?: string;
  skipAuthRefresh?: boolean;
  traceId?: string;
}

export interface ApiMetaResult<T> {
  data: T;
  status: number;
  traceId: string;
  replayed: boolean;
}

import { APP_CONFIG } from '@/lib/config';

type TokenGetter = () => string | null;
type TokenRefresher = () => Promise<string | null>;
type TraceListener = (entry: TraceLogEntry) => void;

export interface TraceLogEntry {
  id: string;
  method: string;
  path: string;
  status: number;
  traceId: string;
  durationMs: number;
  replayed: boolean;
  timestamp: string;
  error?: string;
}

let getTokenFn: TokenGetter = () => null;
let refreshTokenFn: TokenRefresher = async () => null;
let traceListener: TraceListener | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function configureApiClient(handlers: {
  getToken: TokenGetter;
  refreshToken: TokenRefresher;
  onTrace?: TraceListener;
}) {
  getTokenFn = handlers.getToken;
  refreshTokenFn = handlers.refreshToken;
  traceListener = handlers.onTrace ?? null;
}

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Serializa query params en snake_case omitiendo valores vacíos o undefined.
 */
export function buildQuery(
  params?: Record<string, string | number | boolean | null | undefined>,
): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null || val === '') continue;
    search.set(key, String(val));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function performRequest<T>(
  path: string,
  options: ApiFetchOptions,
  isRetry: boolean,
): Promise<ApiMetaResult<T>> {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const method = (options.method ?? 'GET').toUpperCase();
  const traceId = options.traceId ?? createUuid();
  const token = options.token !== undefined ? options.token : getTokenFn();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
    'X-Trace-Id': traceId,
    ...(options.headers ?? {}),
  };

  const url = path.startsWith('http') ? path : `${APP_CONFIG.apiUrl}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      headers,
      cache: options.cache ?? 'no-store',
    });
  } catch (networkErr) {
    const durationMs = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - started,
    );
    const message =
      networkErr instanceof Error
        ? `No se pudo conectar con ${APP_CONFIG.apiUrl}. Verifica que el backend esté encendido en :4000.`
        : 'Error de red al consultar la API.';
    traceListener?.({
      id: createUuid(),
      method,
      path,
      status: 0,
      traceId,
      durationMs,
      replayed: false,
      timestamp: new Date().toISOString(),
      error: message,
    });
    throw new ApiError(0, { statusCode: 0, error: 'NetworkError', message, trace_id: traceId });
  }

  // Cola single-flight para refresh token en 401
  if (
    response.status === 401 &&
    !isRetry &&
    !options.skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
    if (!refreshPromise) {
      refreshPromise = refreshTokenFn().finally(() => {
        refreshPromise = null;
      });
    }
    const nextToken = await refreshPromise;
    if (nextToken) {
      return performRequest<T>(path, { ...options, token: nextToken }, true);
    }
  }

  const text = await response.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
  }

  const responseTraceId =
    response.headers.get('x-trace-id') ??
    (typeof parsed === 'object' && parsed !== null && 'trace_id' in parsed
      ? String((parsed as { trace_id: unknown }).trace_id)
      : traceId);

  // Nota: main.ts del backend no incluye exposedHeaders CORS; detectamos replay por header O status 200 con Idempotency-Key.
  const replayed =
    response.headers.get('x-idempotency-replayed') === 'true' ||
    (Boolean(options.idempotencyKey) && response.status === 200);

  const durationMs = Math.round(
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - started,
  );

  if (!response.ok) {
    const errPayload =
      typeof parsed === 'object' && parsed !== null
        ? { ...(parsed as Record<string, unknown>), trace_id: responseTraceId }
        : { message: String(parsed), trace_id: responseTraceId };
    const apiErr = new ApiError(response.status, errPayload);
    traceListener?.({
      id: createUuid(),
      method,
      path,
      status: response.status,
      traceId: responseTraceId,
      durationMs,
      replayed,
      timestamp: new Date().toISOString(),
      error: apiErr.message,
    });
    throw apiErr;
  }

  traceListener?.({
    id: createUuid(),
    method,
    path,
    status: response.status,
    traceId: responseTraceId,
    durationMs,
    replayed,
    timestamp: new Date().toISOString(),
  });

  return {
    data: parsed as T,
    status: response.status,
    traceId: responseTraceId,
    replayed,
  };
}

export async function apiFetchWithMeta<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<ApiMetaResult<T>> {
  return performRequest<T>(path, options, false);
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const result = await performRequest<T>(path, options, false);
  return result.data;
}
