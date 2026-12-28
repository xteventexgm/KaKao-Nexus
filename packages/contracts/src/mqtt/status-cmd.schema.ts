import { z } from 'zod';

export const DeviceStatusPayloadSchema = z
  .object({
    device_id: z.string().min(3).max(64),
    site_id: z.enum(['SEDE-MCH', 'SEDE-GYE', 'SEDE-UIO']),
    status: z.enum(['online', 'offline']),
    timestamp: z.string().datetime({ offset: true }),
    firmware_version: z.string().max(32).optional(),
  })
  .strict();

export const DeviceCommandActionSchema = z.enum([
  'SET_MODE',
  'ALARM_ON',
  'ALARM_OFF',
  'SET_INTERVAL',
]);

export const DeviceCommandPayloadSchema = z
  .object({
    command_id: z.string().uuid(),
    target_device_id: z.string().min(3).max(64),
    action: DeviceCommandActionSchema,
    payload: z.record(z.unknown()).default({}),
    timestamp: z.string().datetime({ offset: true }),
  })
  .strict();

export type DeviceStatusPayload = z.infer<typeof DeviceStatusPayloadSchema>;
export type DeviceCommandAction = z.infer<typeof DeviceCommandActionSchema>;
export type DeviceCommandPayload = z.infer<typeof DeviceCommandPayloadSchema>;
