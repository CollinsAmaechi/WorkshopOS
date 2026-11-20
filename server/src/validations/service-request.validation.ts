import { z } from "zod";

export const createServiceRequestSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(2000).optional(),
  preferredTechnicianId: z.string().uuid().nullable().optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
});

export const reviewServiceRequestSchema = z.object({
  decision: z.enum(["ACCEPTED", "REJECTED"]),
  assignedTechnicianId: z.string().uuid().nullable().optional(),
});

export type CreateServiceRequestInput = z.infer<typeof createServiceRequestSchema>;
export type ReviewServiceRequestInput = z.infer<typeof reviewServiceRequestSchema>;
