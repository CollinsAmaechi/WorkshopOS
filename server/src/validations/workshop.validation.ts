import { z } from "zod";

export const createWorkshopSchema = z.object({
  name: z.string().trim().min(3).max(100),
});

export type CreateWorkshopInput = z.infer<
  typeof createWorkshopSchema
>;

export const createWorkshopMembershipSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum([
    "MANAGER",
    "TECHNICIAN",
    "STOREKEEPER",
  ]).default("TECHNICIAN"),
});

export type CreateWorkshopMembershipInput = z.infer<
  typeof createWorkshopMembershipSchema
>;