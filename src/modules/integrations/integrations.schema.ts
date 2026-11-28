import { z } from "zod";

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(2).max(200),
});