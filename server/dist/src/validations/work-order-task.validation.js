"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateWorkOrderTaskStatusSchema = exports.updateWorkOrderTaskSchema = exports.createWorkOrderTaskSchema = void 0;
const zod_1 = require("zod");
exports.createWorkOrderTaskSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(3).max(150),
    description: zod_1.z
        .string()
        .trim()
        .max(2000)
        .nullable()
        .optional(),
    assignedToId: zod_1.z
        .string()
        .uuid()
        .nullable()
        .optional(),
    dueDate: zod_1.z.coerce.date().nullable().optional(),
});
exports.updateWorkOrderTaskSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(3).max(150).optional(),
    description: zod_1.z
        .string()
        .trim()
        .max(2000)
        .nullable()
        .optional(),
    assignedToId: zod_1.z
        .string()
        .uuid()
        .nullable()
        .optional(),
    dueDate: zod_1.z.coerce.date().nullable().optional(),
});
exports.updateWorkOrderTaskStatusSchema = zod_1.z.object({
    status: zod_1.z.enum([
        "OPEN",
        "IN_PROGRESS",
        "COMPLETED",
        "CANCELLED",
    ]),
});
//# sourceMappingURL=work-order-task.validation.js.map