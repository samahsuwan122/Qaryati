
import { z } from "zod";

export const ACTIVITY_TYPES = ["crop", "livestock", "craft", "industry", "other"] as const;

export const villageIdParamSchema = z.object({
  villageId: z.coerce.number().int().positive(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createAgricultureSchema = z.strictObject({
  activity_name: z.string().trim().min(2).max(150),
  activity_type: z.enum(ACTIVITY_TYPES),
  description: z.string().trim().max(2000).optional(),
  source_id: z.number().int().positive().optional(),
});

export const updateAgricultureSchema = createAgricultureSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const listAgricultureQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  activity_type: z.enum(ACTIVITY_TYPES).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort_by: z.enum(["activity_name", "created_at"]).default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateAgricultureInput = z.infer<typeof createAgricultureSchema>;
export type UpdateAgricultureInput = z.infer<typeof updateAgricultureSchema>;
export type ListAgricultureQuery = z.infer<typeof listAgricultureQuerySchema>;
