
import { z } from "zod";

export const createInventoryItemSchema = z.object({
  name: z.string().trim().min(2).max(150),
  sku: z.string().trim().min(2).max(80),
  supplierId: z.string().uuid().nullable().optional(),
  minStock: z.coerce.number().int().min(0).default(0),
  unitPrice: z.coerce.number().finite().min(0).default(0),
});

export const updateInventoryItemSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    sku: z.string().trim().min(2).max(80).optional(),
    supplierId: z.string().uuid().nullable().optional(),
    minStock: z.coerce.number().int().min(0).optional(),
    unitPrice: z.coerce.number().finite().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const createStockMovementSchema = z
  .object({
    type: z.enum(["IN", "OUT", "ADJUST"]),
    quantity: z.coerce.number().int().refine((value) => value !== 0, {
      message: "Quantity cannot be zero",
    }),
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "ADJUST" && data.quantity < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "IN and OUT quantities must be positive",
      });
    }

    if (data.type === "ADJUST" && !data.reason?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "A reason is required for stock adjustments",
      });
    }
  });

export type CreateInventoryItemInput = z.infer<
  typeof createInventoryItemSchema
>;

export type UpdateInventoryItemInput = z.infer<
  typeof updateInventoryItemSchema
>;

export type CreateStockMovementInput = z.infer<
  typeof createStockMovementSchema
>;
