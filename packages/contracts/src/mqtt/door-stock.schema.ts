import { z } from 'zod';

export const DoorStockEventTypeSchema = z.enum([
  'DOOR_OPEN',
  'DOOR_CLOSE',
  'HOPPER_LEVEL',
]);

/**
 * Payload de sensores door-01..02 y stock-01 (QoS 1).
 */
export const DoorStockEventPayloadSchema = z
  .object({
    message_id: z.string().uuid(),
    device_id: z.string().min(3).max(64),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    warehouse_id: z.string().min(3).max(64),
    timestamp: z.string().datetime({ offset: true }),
    event_type: DoorStockEventTypeSchema,
    door_open_seconds: z.number().min(0).optional(),
    hopper_level_pct: z.number().min(0).max(100).optional(),
    replayed: z.boolean().default(false),
  })
  .strict();

export type DoorStockEventType = z.infer<typeof DoorStockEventTypeSchema>;
export type DoorStockEventPayload = z.infer<typeof DoorStockEventPayloadSchema>;
