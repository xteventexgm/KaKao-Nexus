import { z } from 'zod';

export const AiToolSourceSchema = z.object({
  endpoint: z.string(),
  generated_at: z.string().datetime({ offset: true }),
  site_scope: z.string(),
  filters: z.record(z.unknown()).default({}),
});

export function createAiToolResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    data: dataSchema,
    source: AiToolSourceSchema,
  });
}

export type AiToolSource = z.infer<typeof AiToolSourceSchema>;
