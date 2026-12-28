import { z } from 'zod';

export const BiometricEventTypeSchema = z.enum([
  'FINGERPRINT_MATCH',
  'FINGERPRINT_DENIED',
  'TAMPER',
]);

export const BiometricModeSchema = z.enum(['ACCESS', 'APPROVAL_SIGN']);

export const Sha256TemplateHashSchema = z
  .string()
  .regex(/^sha256:[a-f0-9]{64}$/, 'template_hash debe cumplir el formato sha256:<64 hex chars>');

/**
 * Payload exacto publicado por el lector físico bio-01 (QoS 2).
 * Usa .strict() para garantizar la Regla de Oro Biométrica:
 * rechaza imágenes, plantillas crudas o cualquier campo no autorizado.
 */
export const BiometricEventPayloadSchema = z
  .object({
    message_id: z.string().uuid(),
    device_id: z.string().min(3).max(64),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string().min(3).max(64),
    timestamp: z.string().datetime({ offset: true }),
    event_type: BiometricEventTypeSchema,
    mode: BiometricModeSchema,
    employee_code: z.string().max(64).default(''),
    template_hash: Sha256TemplateHashSchema.optional(),
    confidence: z.number().int().min(0).max(100),
    consecutive_failures: z.number().int().min(0),
    approval_id: z.string().min(1).max(64).optional(),
    replayed: z.boolean().default(false),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.event_type === 'FINGERPRINT_MATCH') {
      if (!val.employee_code) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['employee_code'],
          message: 'employee_code es obligatorio en FINGERPRINT_MATCH',
        });
      }
      if (!val.template_hash) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['template_hash'],
          message: 'template_hash es obligatorio en FINGERPRINT_MATCH',
        });
      }
    }
    if (val.mode === 'APPROVAL_SIGN' && val.event_type === 'FINGERPRINT_MATCH' && !val.approval_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['approval_id'],
        message: 'approval_id es obligatorio cuando mode == APPROVAL_SIGN',
      });
    }
  });

export type BiometricEventType = z.infer<typeof BiometricEventTypeSchema>;
export type BiometricMode = z.infer<typeof BiometricModeSchema>;
export type BiometricEventPayload = z.infer<typeof BiometricEventPayloadSchema>;
