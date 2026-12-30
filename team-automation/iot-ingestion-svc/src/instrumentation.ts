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
const serviceName = process.env.OTEL_SERVICE_NAME ?? 'kakao-nexus-iot-ingestion';
let otelEnabled = false;
let sdk: NodeSDK | null = null;

if (endpoint && process.env.NODE_ENV !== 'test') {
  const baseUrl = endpoint.replace(/\/$/, '');
  sdk = new NodeSDK({
    serviceName,
    traceExporter: new OTLPTraceExporter({ url: `${baseUrl}/v1/traces` }),
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({ url: `${baseUrl}/v1/metrics` }),
        exportIntervalMillis: 15_000,
      }),
    ],
    logRecordProcessors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({ url: `${baseUrl}/v1/logs` }),
      }),
    ],
    instrumentations: [getNodeAutoInstrumentations()],
  });

  sdk.start();
  otelEnabled = true;
}

const meter = metrics.getMeter(serviceName);

export const iotMetrics = {
  messagesIngested: meter.createCounter('iot_messages_ingested_total', {
    description: 'Total valid MQTT messages ingested into TimescaleDB iot.*',
  }),
  duplicatesSkipped: meter.createCounter('iot_duplicate_total', {
    description: 'Total duplicate MQTT messages filtered by Redis message_id dedup',
  }),
  deadLettered: meter.createCounter('iot_dead_letter_total', {
    description: 'Total invalid/out-of-range MQTT messages routed to iot.iot_dead_letter',
  }),
  rulesTriggered: meter.createCounter('iot_rules_triggered_total', {
    description: 'Total dynamic IoT rules triggered (R-CLIM-01..R-OPS-04)',
  }),
  lateMessages: meter.createCounter('iot_late_messages_total', {
    description: 'Total late/replayed MQTT telemetry messages persisted with is_late=true',
  }),
};

const SEVERITY_MAP = {
  INFO: SeverityNumber.INFO,
  WARN: SeverityNumber.WARN,
  ERROR: SeverityNumber.ERROR,
} as const;

export function emitIotLog(
  severity: keyof typeof SEVERITY_MAP,
  message: string,
  attrs: Record<string, string | number | boolean | undefined> = {},
): void {
  const cleanAttrs: Record<string, string | number | boolean> = {
    'service.name': serviceName,
  };
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined) cleanAttrs[k] = v;
  }

  const line = JSON.stringify({
    level: severity,
    time: new Date().toISOString(),
    service: serviceName,
    msg: message,
    ...cleanAttrs,
  });

  if (severity === 'ERROR') {
    console.error(line);
  } else if (process.env.NODE_ENV !== 'test') {
    console.log(line);
  }

  if (!otelEnabled) return;
  try {
    logs.getLogger(serviceName).emit({
      severityNumber: SEVERITY_MAP[severity],
      severityText: severity,
      body: message,
      attributes: cleanAttrs,
    });
  } catch {
    // Nunca interrumpir la ingesta por fallos de telemetria
  }
}

export async function shutdownOtel(): Promise<void> {
  if (sdk) {
    await sdk.shutdown().catch(() => undefined);
  }
}
