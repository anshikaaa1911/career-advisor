import { z } from "zod";

export const accountSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  role: z.enum(["senior", "family", "volunteer", "service_provider"]),
  age: z.number().int().min(18).max(120),
  city: z.string().trim().min(1).max(100),
});
export const emailInputSchema = z.object({ email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()) });
export const loginSchema = z.object({ email: emailInputSchema.shape.email, password: z.string().min(1).max(128) });
export const passwordResetSchema = z.object({ token: z.string().min(40).max(200), password: z.string().min(12).max(128) });
