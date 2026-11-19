"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWorkshopMembershipSchema = exports.createWorkshopSchema = void 0;
const zod_1 = require("zod");
exports.createWorkshopSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(3).max(100),
});
exports.createWorkshopMembershipSchema = zod_1.z.object({
    userId: zod_1.z.string().uuid(),
    role: zod_1.z.enum([
        "MANAGER",
        "TECHNICIAN",
        "STOREKEEPER",
    ]).default("TECHNICIAN"),
});
//# sourceMappingURL=workshop.validation.js.map