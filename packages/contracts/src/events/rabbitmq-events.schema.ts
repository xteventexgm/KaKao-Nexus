import { z } from 'zod';

export const RABBITMQ_EVENT_TYPES = {
  ERP_SALE_CREATED: 'erp.sale.created',
  ERP_INVOICE_REQUESTED: 'erp.invoice.requested',
  ERP_SALE_COMPENSATED: 'erp.sale.compensated',
  IOT_QUARANTINE_TRIGGERED: 'iot.quarantine.triggered',
  IOT_BIOMETRIC_ALERT: 'iot.biometric.alert',
  IOT_BIOMETRIC_SIGNED: 'iot.biometric.signed',
  SCM_REORDER_SUGGESTED: 'scm.reorder.suggested',
  RULES_UPDATED: 'rules.updated',
} as const;

export const RabbitMqEventTypeSchema = z.enum([
  RABBITMQ_EVENT_TYPES.ERP_SALE_CREATED,
  RABBITMQ_EVENT_TYPES.ERP_INVOICE_REQUESTED,
  RABBITMQ_EVENT_TYPES.ERP_SALE_COMPENSATED,
  RABBITMQ_EVENT_TYPES.IOT_QUARANTINE_TRIGGERED,
  RABBITMQ_EVENT_TYPES.IOT_BIOMETRIC_ALERT,
  RABBITMQ_EVENT_TYPES.IOT_BIOMETRIC_SIGNED,
  RABBITMQ_EVENT_TYPES.SCM_REORDER_SUGGESTED,
  RABBITMQ_EVENT_TYPES.RULES_UPDATED,
]);

export const RabbitMqEnvelopeSchema = z.object({
  event_id: z.string().uuid(),
  event_type: RabbitMqEventTypeSchema,
  occurred_at: z.string().datetime({ offset: true }),
  trace_id: z.string().min(1),
  site_id: z.string().optional(),
  aggregate_type: z.string().min(1),
  aggregate_id: z.string().min(1),
  payload: z.record(z.unknown()),
});

export type RabbitMqEventType = z.infer<typeof RabbitMqEventTypeSchema>;
export type RabbitMqEnvelope = z.infer<typeof RabbitMqEnvelopeSchema>;
