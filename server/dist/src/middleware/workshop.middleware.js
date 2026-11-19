"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasWorkshopPermission = exports.userBelongsToWorkshop = exports.workshopExists = void 0;
const zod_1 = require("zod");
const database_1 = require("../config/database");
const isValidWorkshopId = (id) => {
    return zod_1.z.string().uuid().safeParse(id).success;
};
const workshopExists = async (req, res, next) => {
    try {
        const { workshopId } = req.params;
        if (!workshopId || !isValidWorkshopId(workshopId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workshop ID",
            });
        }
        const workshop = await database_1.prisma.workshop.findUnique({
            where: { id: workshopId },
        });
        if (!workshop) {
            return res.status(404).json({
                success: false,
                message: "Workshop not found",
            });
        }
        req.workshop = workshop;
        return next();
    }
    catch (error) {
        return next(error);
    }
};
exports.workshopExists = workshopExists;
const userBelongsToWorkshop = async (req, res, next) => {
    try {
        const workshopId = req.params.workshopId;
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        if (!workshopId || !isValidWorkshopId(workshopId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workshop ID",
            });
        }
        const membership = await database_1.prisma.workshopMembership.findFirst({
            where: {
                userId,
                workshopId,
            },
        });
        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "Access denied: You do not belong to this workshop",
            });
        }
        req.userMembership = membership;
        return next();
    }
    catch (error) {
        return next(error);
    }
};
exports.userBelongsToWorkshop = userBelongsToWorkshop;
const hasWorkshopPermission = (requiredRole) => {
    return (req, res, next) => {
        const membership = req.userMembership;
        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "Workshop membership required",
            });
        }
        const permissions = {
            OWNER: ["OWNER", "MANAGER", "TECHNICIAN", "STOREKEEPER"],
            MANAGER: ["MANAGER", "TECHNICIAN", "STOREKEEPER"],
            TECHNICIAN: ["TECHNICIAN"],
            STOREKEEPER: ["STOREKEEPER"],
        };
        if (!permissions[membership.role].includes(requiredRole)) {
            return res.status(403).json({
                success: false,
                message: "Insufficient workshop permissions",
            });
        }
        return next();
    };
};
exports.hasWorkshopPermission = hasWorkshopPermission;
//# sourceMappingURL=workshop.middleware.js.map