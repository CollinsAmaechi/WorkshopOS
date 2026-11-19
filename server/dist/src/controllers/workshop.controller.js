"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getWorkshopMemberships = exports.createWorkshopMembership = exports.getWorkshopById = exports.getWorkshops = exports.createWorkshop = void 0;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const workshop_validation_1 = require("../validations/workshop.validation");
const workshop_service_1 = require("../services/workshop.service");
const handleControllerError = (res, error) => {
    if (error instanceof zod_1.ZodError) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: error.issues,
        });
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002") {
        return res.status(409).json({
            success: false,
            message: "This record already exists",
        });
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003") {
        return res.status(404).json({
            success: false,
            message: "Referenced user or workshop was not found",
        });
    }
    console.error("Workshop controller error:", error);
    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
};
const createWorkshop = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const { name } = workshop_validation_1.createWorkshopSchema.parse(req.body);
        const workshop = await (0, workshop_service_1.createWorkshop)({ name }, req.user.id);
        return res.status(201).json({
            success: true,
            message: "Workshop created successfully",
            data: workshop,
        });
    }
    catch (error) {
        return handleControllerError(res, error);
    }
};
exports.createWorkshop = createWorkshop;
const getWorkshops = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const workshops = await (0, workshop_service_1.getWorkshops)(req.user.id);
        return res.status(200).json({
            success: true,
            message: "Workshops retrieved successfully",
            data: workshops,
        });
    }
    catch (error) {
        return handleControllerError(res, error);
    }
};
exports.getWorkshops = getWorkshops;
const getWorkshopById = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const { workshopId } = req.params;
        if (!workshopId) {
            return res.status(400).json({
                success: false,
                message: "Workshop ID required",
            });
        }
        const workshop = await (0, workshop_service_1.getWorkshopById)(workshopId);
        if (!workshop) {
            return res.status(404).json({
                success: false,
                message: "Workshop not found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Workshop retrieved successfully",
            data: workshop,
        });
    }
    catch (error) {
        return handleControllerError(res, error);
    }
};
exports.getWorkshopById = getWorkshopById;
const createWorkshopMembership = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const { workshopId } = req.params;
        if (!workshopId) {
            return res.status(400).json({
                success: false,
                message: "Workshop ID required",
            });
        }
        const { userId, role } = workshop_validation_1.createWorkshopMembershipSchema.parse(req.body);
        const membership = await (0, workshop_service_1.createWorkshopMembership)({ userId, role }, workshopId);
        return res.status(201).json({
            success: true,
            message: "Workshop member added successfully",
            data: membership,
        });
    }
    catch (error) {
        return handleControllerError(res, error);
    }
};
exports.createWorkshopMembership = createWorkshopMembership;
const getWorkshopMemberships = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const { workshopId } = req.params;
        if (!workshopId) {
            return res.status(400).json({
                success: false,
                message: "Workshop ID required",
            });
        }
        const memberships = await (0, workshop_service_1.getWorkshopMemberships)(workshopId);
        return res.status(200).json({
            success: true,
            message: "Workshop memberships retrieved successfully",
            data: memberships,
        });
    }
    catch (error) {
        return handleControllerError(res, error);
    }
};
exports.getWorkshopMemberships = getWorkshopMemberships;
//# sourceMappingURL=workshop.controller.js.map