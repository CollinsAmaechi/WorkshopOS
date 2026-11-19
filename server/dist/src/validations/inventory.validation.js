"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createStockMovementSchema = exports.updateInventoryItemSchema = exports.createInventoryItemSchema = void 0;
const zod_1 = require("zod");
exports.createInventoryItemSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(150),
    sku: zod_1.z.string().trim().min(2).max(80),
    supplierId: zod_1.z.string().uuid().nullable().optional(),
    minStock: zod_1.z.coerce.number().int().min(0).default(0),
    unitPrice: zod_1.z.coerce.number().finite().min(0).default(0),
});
exports.updateInventoryItemSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(2).max(150).optional(),
    sku: zod_1.z.string().trim().min(2).max(80).optional(),
    supplierId: zod_1.z.string().uuid().nullable().optional(),
    minStock: zod_1.z.coerce.number().int().min(0).optional(),
    unitPrice: zod_1.z.coerce.number().finite().min(0).optional(),
})
    .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
});
exports.createStockMovementSchema = zod_1.z
    .object({
    type: zod_1.z.enum(["IN", "OUT", "ADJUST"]),
    quantity: zod_1.z.coerce.number().int().refine((value) => value !== 0, {
        message: "Quantity cannot be zero",
    }),
    reason: zod_1.z.string().trim().max(500).nullable().optional(),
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
//# sourceMappingURL=inventory.validation.js.map