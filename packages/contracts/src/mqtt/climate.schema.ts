import { z } from 'zod';

/**
 * Payload de telemetría climática env-01..03 (QoS 1).
 * Rango físico aceptado por ingesta: T in [-10, 60] °C, HR in [0, 100] %.
 */
export const ClimateTelemetryPayloadSchema = z
  .object({
    message_id: z.string().uuid(),
    device_id: z.string().min(3).max(64),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string().min(3).max(64),
    timestamp: z.string().datetime({ offset: true }),
    temperature_c: z.number().min(-10).max(60),
    humidity_pct: z.number().min(0).max(100),
    battery_pct: z.number().min(0).max(100).optional(),
    replayed: z.boolean().default(false),
  })
  .strict();

export type ClimateTelemetryPayload = z.infer<typeof ClimateTelemetryPayloadSchema>;
