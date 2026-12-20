import { z } from "zod";

export const locationUpdateSchema = z.object({
  enabled: z.boolean(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  allowedUserIds: z.array(z.number().int().positive()).max(50).default([]),
  available: z.boolean().optional(),
}).refine((value) => !value.enabled || value.latitude !== undefined && value.longitude !== undefined, { message: "Coordinates are required when location sharing is enabled." });
