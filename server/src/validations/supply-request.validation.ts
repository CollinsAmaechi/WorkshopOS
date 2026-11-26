import { z } from "zod";

export const createSupplyRequestSchema = z.object({
  itemName: z.string().trim().min(2).max(150),
  inventoryItemId: z.string().uuid().nullable().optional(),
  quantityRequested: z.coerce.number().int().min(1).max(100000),
  reason: z.string().trim().max(500).nullable().optional(),
});

export const reviewSupplyRequestSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  quantityApproved: z.coerce.number().int().min(1).max(100000).optional(),
  inventoryItemId: z.string().uuid().nullable().optional(),
}).superRefine((data, ctx) => {
  if (data.decision === "APPROVED" && data.quantityApproved === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["quantityApproved"],
      message: "Approved quantity is required",
    });
  }
});

export type CreateSupplyRequestInput = z.infer<typeof createSupplyRequestSchema>;
export type ReviewSupplyRequestInput = z.infer<typeof reviewSupplyRequestSchema>;
