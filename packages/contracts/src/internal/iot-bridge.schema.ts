import { z } from 'zod';
import { Sha256TemplateHashSchema } from '../mqtt/biometric.schema';

export const InternalQuarantineRequestSchema = z
  .object({
    message_id: z.string().uuid(),
    rule_code: z.string().default('R-CLIM-01'),
    device_id: z.string(),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string(),
    temperature_c: z.number().optional(),
    humidity_pct: z.number().optional(),
    reason: z.string().min(3).max(500),
    timestamp: z.string().datetime({ offset: true }),
  })
  .strict();

export const InternalBiometricAccessRequestSchema = z
  .object({
    message_id: z.string().uuid(),
    device_id: z.string(),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string(),
    event_type: z.enum(['FINGERPRINT_MATCH', 'FINGERPRINT_DENIED', 'TAMPER']),
    employee_code: z.string().max(64).default(''),
    template_hash: Sha256TemplateHashSchema.optional(),
    confidence: z.number().int().min(0).max(100),
    consecutive_failures: z.number().int().min(0),
    replayed: z.boolean().default(false),
    timestamp: z.string().datetime({ offset: true }),
  })
  .strict();

export const InternalBiometricSignRequestSchema = z
  .object({
    message_id: z.string().uuid(),
    device_id: z.string(),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string(),
    approval_id: z.string().min(1),
    employee_code: z.string().min(1),
    template_hash: Sha256TemplateHashSchema,
    confidence: z.number().int().min(0).max(100),
    timestamp: z.string().datetime({ offset: true }),
  })
  .strict();

export const InternalOperationalAlertRequestSchema = z
  .object({
    message_id: z.string().uuid(),
    rule_code: z.string().default('R-OPS-04'),
    device_id: z.string(),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string(),
    alert_kind: z.enum(['DOOR_OPEN_EXCEEDED', 'HOPPER_LOW']),
    door_open_seconds: z.number().min(0).optional(),
    hopper_level_pct: z.number().min(0).max(100).optional(),
    reason: z.string().min(3).max(500),
    timestamp: z.string().datetime({ offset: true }),
  })
  .strict();

export type InternalQuarantineRequest = z.infer<typeof InternalQuarantineRequestSchema>;
export type InternalBiometricAccessRequest = z.infer<typeof InternalBiometricAccessRequestSchema>;
export type InternalBiometricSignRequest = z.infer<typeof InternalBiometricSignRequestSchema>;
export type InternalOperationalAlertRequest = z.infer<typeof InternalOperationalAlertRequestSchema>;
