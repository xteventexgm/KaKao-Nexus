import { metrics } from '@opentelemetry/api';
import { SeverityNumber, logs } from '@opentelemetry/api-logs';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';

const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
const serviceName = process.env.OTEL_SERVICE_NAME ?? 'kakao-nexus-backend';
let otelEnabled = false;

if (endpoint && process.env.NODE_ENV !== 'test') {
  const baseUrl = endpoint.replace(/\/$/, '');

  const sdk = new NodeSDK({
    serviceName,
    traceExporter: new OTLPTraceExporter({
      url: `${baseUrl}/v1/traces`,
    }),
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
          url: `${baseUrl}/v1/metrics`,
        }),
        exportIntervalMillis: 15_000,
      }),
    ],
    logRecordProcessors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${baseUrl}/v1/logs`,
        }),
      }),
    ],
    instrumentations: [getNodeAutoInstrumentations()],
  });

  sdk.start();
  otelEnabled = true;

  process.on('SIGTERM', () => {
    void sdk.shutdown().finally(() => process.exit(0));
  });
}

const meter = metrics.getMeter(serviceName);
const httpRequestsCounter = meter.createCounter('http_server_requests_total', {
  description: 'Total HTTP requests processed by backend (low cardinality)',
});
const httpRequestDurationMs = meter.createHistogram('http_server_request_duration_ms', {
  description: 'HTTP request duration in milliseconds',
  unit: 'ms',
});

export type OtelLogSeverity = 'INFO' | 'WARN' | 'ERROR';

const SEVERITY_MAP: Record<OtelLogSeverity, SeverityNumber> = {
  INFO: SeverityNumber.INFO,
  WARN: SeverityNumber.WARN,
  ERROR: SeverityNumber.ERROR,
};

export function emitOtelAuditLog(
  severity: OtelLogSeverity,
  body: string,
  attributes: Record<string, string | number | boolean | undefined>,
): void {
  if (!otelEnabled) return;

  try {
    const cleanAttributes: Record<string, string | number | boolean> = {
      'service.name': serviceName,
    };
    for (const [key, value] of Object.entries(attributes)) {
      if (value !== undefined) {
        cleanAttributes[key] = value;
      }
    }

    logs.getLogger(serviceName).emit({
      severityNumber: SEVERITY_MAP[severity],
      severityText: severity,
      body,
      attributes: cleanAttributes,
    });
  } catch {
    // Nunca interrumpir el flujo HTTP por errores de telemetría
  }
}

export interface HttpTelemetryEvent {
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  traceId: string;
  userId?: string;
  siteId?: string;
}

export function recordOtelHttpTelemetry(event: HttpTelemetryEvent): void {
  if (!otelEnabled) return;

  try {
    const metricAttrs = {
      http_method: event.method,
      http_status_code: String(event.statusCode),
    };
    httpRequestsCounter.add(1, metricAttrs);
    httpRequestDurationMs.record(Number(event.durationMs.toFixed(2)), metricAttrs);

    const severity: OtelLogSeverity =
      event.statusCode >= 500 ? 'ERROR' : event.statusCode >= 400 ? 'WARN' : 'INFO';

    emitOtelAuditLog(severity, `HTTP ${event.method} ${event.path} ${event.statusCode}`, {
      trace_id: event.traceId,
      http_method: event.method,
      http_path: event.path,
      http_status: event.statusCode,
      duration_ms: Number(event.durationMs.toFixed(2)),
      user_id: event.userId,
      site_id: event.siteId,
    });
  } catch {
    // Nunca interrumpir el flujo HTTP por errores de telemetría
  }
}
