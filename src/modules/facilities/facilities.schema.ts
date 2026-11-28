import { z } from "zod";

export const FACILITY_TYPES = [
  "school",
  "clinic",
  "library",
  "community_center",
  "park",
  "sports_facility",
  "other",
] as const;

export const villageIdParamSchema = z.object({
  villageId: z.coerce.number().int().positive(),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const facilityBaseSchema = z.strictObject({
  name: z.string().trim().min(2).max(150),
  facility_type: z.enum(FACILITY_TYPES),
  description: z.string().trim().max(2000).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  source_id: z.number().int().positive().optional(),
});

const coordinatesTogether = (d: { latitude?: number; longitude?: number }) =>
  (d.latitude === undefined) === (d.longitude === undefined);

const coordinatesError = {
  message: "latitude and longitude must be provided together",
  path: ["latitude"],
};

export const createFacilitySchema = facilityBaseSchema.refine(coordinatesTogether, coordinatesError);

export const updateFacilitySchema = facilityBaseSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: "At least one field must be provided" })
  .refine(coordinatesTogether, coordinatesError);

export const listFacilitiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  facility_type: z.enum(FACILITY_TYPES).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort_by: z.enum(["name", "created_at"]).default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateFacilityInput = z.infer<typeof createFacilitySchema>;
export type UpdateFacilityInput = z.infer<typeof updateFacilitySchema>;
export type ListFacilitiesQuery = z.infer<typeof listFacilitiesQuerySchema>;