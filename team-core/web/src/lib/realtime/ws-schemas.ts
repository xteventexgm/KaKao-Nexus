import { z } from 'zod';

// Espejo exacto de packages/contracts/src/events/ws-events.schema.ts
export const WS_EVENT_NAMES = {
  TELEMETRY_UPDATED: 'telemetry.updated',
  ALERT_TRIGGERED: 'alert.triggered',
  ALERT_ACKNOWLEDGED: 'alert.acknowledged',
  BIOMETRIC_EVENT: 'biometric.event',
  DEVICE_STATUS: 'device.status',
  APPROVAL_UPDATED: 'approval.updated',
} as const;

export const WsSeveritySchema = z.enum(['CRITICA', 'ALTA', 'MEDIA', 'INFO']);

export const TelemetryUpdatedEventSchema = z.object({
  event: z.literal(WS_EVENT_NAMES.TELEMETRY_UPDATED),
  site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
  warehouse_id: z.string(),
  device_id: z.string(),
  timestamp: z.string().datetime({ offset: true }),
  temperature_c: z.number().optional(),
  humidity_pct: z.number().optional(),
  door_open_seconds: z.number().optional(),
  hopper_level_pct: z.number().optional(),
  is_late: z.boolean().default(false),
});

export const AlertTriggeredEventSchema = z.object({
  event: z.literal(WS_EVENT_NAMES.ALERT_TRIGGERED),
  alert_id: z.string(),
  rule_code: z.string(),
  site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
  warehouse_id: z.string().optional(),
  device_id: z.string().optional(),
  severity: WsSeveritySchema,
  title: z.string(),
  message: z.string(),
  timestamp: z.string().datetime({ offset: true }),
});

export const BiometricWsEventSchema = z.object({
  event: z.literal(WS_EVENT_NAMES.BIOMETRIC_EVENT),
  site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
  warehouse_id: z.string(),
  device_id: z.string(),
  event_type: z.enum(['FINGERPRINT_MATCH', 'FINGERPRINT_DENIED', 'TAMPER']),
  mode: z.enum(['ACCESS', 'APPROVAL_SIGN']),
  employee_code: z.string().optional(),
  consecutive_failures: z.number().int().min(0),
  dispatch_blocked: z.boolean(),
  timestamp: z.string().datetime({ offset: true }),
});

export const DeviceStatusWsEventSchema = z.object({
  event: z.literal(WS_EVENT_NAMES.DEVICE_STATUS),
  device_id: z.string(),
  site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
  status: z.enum(['online', 'offline']),
  timestamp: z.string().datetime({ offset: true }),
});

export const ApprovalUpdatedWsEventSchema = z.object({
  event: z.literal(WS_EVENT_NAMES.APPROVAL_UPDATED),
  approval_id: z.string(),
  site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
  status: z.enum(['PENDIENTE', 'APROBADA', 'RECHAZADA']),
  verification_method: z.enum(['WEB', 'MOBILE', 'BIOMETRIC_PHYSICAL']).optional(),
  decided_by: z.string().optional(),
  decided_at: z.string().datetime({ offset: true }).optional(),
});

export const AlertAcknowledgedWsEventSchema = z.object({
  event: z.literal(WS_EVENT_NAMES.ALERT_ACKNOWLEDGED),
  alert_id: z.string(),
  site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
  status: z.literal('RECONOCIDA'),
  acknowledged_by: z.string(),
  acknowledged_at: z.string().datetime({ offset: true }),
});

export const WsEventSchema = z.discriminatedUnion('event', [
  TelemetryUpdatedEventSchema,
  AlertTriggeredEventSchema,
  AlertAcknowledgedWsEventSchema,
  BiometricWsEventSchema,
  DeviceStatusWsEventSchema,
  ApprovalUpdatedWsEventSchema,
]);

export type TelemetryUpdatedEvent = z.infer<typeof TelemetryUpdatedEventSchema>;
export type AlertTriggeredEvent = z.infer<typeof AlertTriggeredEventSchema>;
export type AlertAcknowledgedWsEvent = z.infer<typeof AlertAcknowledgedWsEventSchema>;
export type BiometricWsEvent = z.infer<typeof BiometricWsEventSchema>;
export type DeviceStatusWsEvent = z.infer<typeof DeviceStatusWsEventSchema>;
export type ApprovalUpdatedWsEvent = z.infer<typeof ApprovalUpdatedWsEventSchema>;
export type WsEvent = z.infer<typeof WsEventSchema>;
