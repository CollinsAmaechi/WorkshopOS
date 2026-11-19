"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateWorkOrderStatusSchema = exports.updateWorkOrderSchema = exports.createWorkOrderSchema = void 0;
const zod_1 = require("zod");
exports.createWorkOrderSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(3).max(150),
    description: zod_1.z.string().trim().max(2000).nullable().optional(),
    customerId: zod_1.z.string().uuid().nullable().optional(),
    assignedToId: zod_1.z.string().uuid().nullable().optional(),
    priority: zod_1.z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
    dueDate: zod_1.z.coerce.date().nullable().optional(),
});
exports.updateWorkOrderSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(3).max(150).optional(),
    description: zod_1.z.string().trim().max(2000).nullable().optional(),
    customerId: zod_1.z.string().uuid().nullable().optional(),
    priority: zod_1.z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
    dueDate: zod_1.z.coerce.date().nullable().optional(),
});
exports.updateWorkOrderStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
});
//# sourceMappingURL=work-order.validation.js.map