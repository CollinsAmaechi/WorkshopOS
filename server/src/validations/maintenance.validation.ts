import { z } from "zod";

export const createMaintenanceSchema = z.object({
  assetId: z.string().uuid(),
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(2000).nullable().optional(),
  scheduledDate: z.coerce.date().nullable().optional(),
  cost: z.coerce.number().min(0).max(9999999999.99).nullable().optional(),
  assignedToId: z.string().uuid().nullable().optional(),
});

export const updateMaintenanceSchema = z
  .object({
    title: z.string().trim().min(3).max(150).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    scheduledDate: z.coerce.date().nullable().optional(),
    cost: z.coerce.number().min(0).max(9999999999.99).nullable().optional(),
    assignedToId: z.string().uuid().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const updateMaintenanceStatusSchema = z.object({
  status: z.enum([
    "SCHEDULED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ]),
});

export type CreateMaintenanceInput = z.infer<
  typeof createMaintenanceSchema
>;

export type UpdateMaintenanceInput = z.infer<
  typeof updateMaintenanceSchema
>;

export type UpdateMaintenanceStatusInput = z.infer<
  typeof updateMaintenanceStatusSchema
>;