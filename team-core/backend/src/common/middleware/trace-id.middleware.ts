import { randomUUID } from 'crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import { context, trace } from '@opentelemetry/api';
import { NextFunction, Request, Response } from 'express';
import { recordOtelHttpTelemetry } from '../../instrumentation';

export type TracedRequest = Request & {
  traceId?: string;
  user?: { sub?: string; siteId?: string | null };
};

const VALID_TRACE_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;
const ZERO_OTEL_TRACE_ID = '00000000000000000000000000000000';

export function sanitizeTraceId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !VALID_TRACE_ID_RE.test(trimmed)) return null;
  return trimmed;
}

export function resolveOrCreateTraceId(req: TracedRequest): string {
  const existing = sanitizeTraceId(req.traceId);
  if (existing) return existing;

  const incoming = sanitizeTraceId(req.headers['x-trace-id']);
  if (incoming) return incoming;

  const activeSpan = trace.getSpan(context.active());
  const otelTraceId = activeSpan?.spanContext().traceId;
  if (otelTraceId && otelTraceId !== ZERO_OTEL_TRACE_ID && VALID_TRACE_ID_RE.test(otelTraceId)) {
    return otelTraceId;
  }

  return randomUUID();
}

export function traceIdMiddleware(req: TracedRequest, res: Response, next: NextFunction): void {
  const traceId = resolveOrCreateTraceId(req);
  const alreadyHooked = Boolean((req as { __kakaoTelemetryHooked?: boolean }).__kakaoTelemetryHooked);
  req.traceId = traceId;
  req.headers['x-trace-id'] = traceId;
  res.setHeader('X-Trace-Id', traceId);

  const activeSpan = trace.getSpan(context.active());
  if (activeSpan) {
    activeSpan.setAttribute('kakao.trace_id', traceId);
  }

  if (!alreadyHooked && typeof res.on === 'function') {
    (req as { __kakaoTelemetryHooked?: boolean }).__kakaoTelemetryHooked = true;
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const pathOnly = (req.originalUrl ?? req.url ?? '').split('?')[0];
      if (pathOnly === '/api/v1/health/live') return;
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      recordOtelHttpTelemetry({
        method: req.method,
        path: pathOnly,
        statusCode: res.statusCode,
        durationMs,
        traceId,
        userId: req.user?.sub,
        siteId: req.user?.siteId ?? undefined,
      });
    });
  }

  next();
}

@Injectable()
export class TraceIdMiddleware implements NestMiddleware {
  use(req: TracedRequest, res: Response, next: NextFunction): void {
    traceIdMiddleware(req, res, next);
  }
}
