import { z } from "zod";

export const customerWorkshopProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
});

export type CustomerWorkshopProfileInput = z.infer<
  typeof customerWorkshopProfileSchema
>;
