
import { z } from "zod";

export const createWorkshopSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

export type CreateWorkshopInput = z.infer<
  typeof createWorkshopSchema
>;

export const createWorkshopInvitationSchema = z.object({
  role: z.enum(["MANAGER", "TECHNICIAN", "STOREKEEPER"]),
  expiresInHours: z.number().int().min(1).max(720).default(168),
});

export type CreateWorkshopInvitationInput = z.infer<
  typeof createWorkshopInvitationSchema
>;

export const acceptWorkshopInvitationSchema = z.object({
  code: z.string().trim().min(8).max(32).transform((value) =>
    value.toUpperCase()
  ),
  role: z.enum(["MANAGER", "TECHNICIAN", "STOREKEEPER"]).optional(),
});

export type AcceptWorkshopInvitationInput = z.infer<
  typeof acceptWorkshopInvitationSchema
>;
