
import { z } from "zod";

// Upper bounds keep values inside the database column types (Int and
// Decimal(12,2)) so oversized input is a 400, not a 500.
const MAX_QUANTITY = 1_000_000;
const MAX_UNIT_PRICE = 9_999_999_999.99;

// Accept numbers or non-empty numeric strings. Plain z.coerce.number() would
// silently turn "", null and false into 0.
const numericInput = z.union([z.number(), z.string().trim().min(1)]);
const wholeQuantity = numericInput.pipe(z.coerce.number().int().min(0).max(MAX_QUANTITY));
const unitPrice = numericInput.pipe(z.coerce.number().finite().min(0).max(MAX_UNIT_PRICE));

export const createInventoryItemSchema = z.object({
  name: z.string().trim().min(2).max(150),
  sku: z.string().trim().min(2).max(80),
  supplierId: z.string().uuid().nullable().optional(),
  minStock: wholeQuantity.default(0),
  unitPrice: unitPrice.default(0),
});

export const updateInventoryItemSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    sku: z.string().trim().min(2).max(80).optional(),
    supplierId: z.string().uuid().nullable().optional(),
    minStock: wholeQuantity.optional(),
    unitPrice: unitPrice.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const createStockMovementSchema = z
  .object({
    type: z.enum(["IN", "OUT", "ADJUST"]),
    quantity: numericInput
      .pipe(z.coerce.number().int().min(-MAX_QUANTITY).max(MAX_QUANTITY))
      .refine((value) => value !== 0, {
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
