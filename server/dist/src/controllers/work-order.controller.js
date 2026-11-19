"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWorkOrder = createWorkOrder;
exports.getWorkOrders = getWorkOrders;
exports.getWorkOrderById = getWorkOrderById;
exports.updateWorkOrder = updateWorkOrder;
exports.updateWorkOrderStatus = updateWorkOrderStatus;
exports.deleteWorkOrder = deleteWorkOrder;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const work_order_validation_1 = require("../validations/work-order.validation");
const work_order_service_1 = require("../services/work-order.service");
function handleControllerError(error, res) {
    if (error instanceof zod_1.ZodError) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: error.issues,
        });
    }
    if (error instanceof work_order_service_1.WorkOrderServiceError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                message: "A conflicting record already exists",
            });
        }
        if (error.code === "P2003") {
            return res.status(400).json({
                success: false,
                message: "Referenced record does not exist",
            });
        }
    }
    console.error("Work order controller error:", error);
    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
}
async function createWorkOrder(req, res) {
    try {
        const input = work_order_validation_1.createWorkOrderSchema.parse(req.body);
        const workOrder = await (0, work_order_service_1.createWorkOrder)(input, req.workshop.id);
        return res.status(201).json({
            success: true,
            message: "Work order created successfully",
            data: workOrder,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function getWorkOrders(req, res) {
    try {
        const workOrders = await (0, work_order_service_1.getWorkOrders)(req.workshop.id, req.user.id, req.userMembership.role);
        return res.status(200).json({
            success: true,
            message: "Work orders retrieved successfully",
            data: workOrders,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function getWorkOrderById(req, res) {
    try {
        const workOrder = await (0, work_order_service_1.getWorkOrderById)(req.workshop.id, req.params.workOrderId);
        if (!workOrder) {
            return res.status(404).json({
                success: false,
                message: "Work order not found",
            });
        }
        // Technicians cannot view another technician's assigned work.
        if (req.userMembership.role === client_1.Role.TECHNICIAN &&
            workOrder.assignedToId !== null &&
            workOrder.assignedToId !== req.user.id) {
            return res.status(404).json({
                success: false,
                message: "Work order not found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Work order retrieved successfully",
            data: workOrder,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function updateWorkOrder(req, res) {
    try {
        const input = work_order_validation_1.updateWorkOrderSchema.parse(req.body);
        const workOrder = await (0, work_order_service_1.updateWorkOrder)(req.workshop.id, req.params.workOrderId, input);
        return res.status(200).json({
            success: true,
            message: "Work order updated successfully",
            data: workOrder,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function updateWorkOrderStatus(req, res) {
    try {
        const { status } = work_order_validation_1.updateWorkOrderStatusSchema.parse(req.body);
        const existing = await (0, work_order_service_1.getWorkOrderById)(req.workshop.id, req.params.workOrderId);
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Work order not found",
            });
        }
        // Technicians can change the status of their own assigned jobs only.
        if (req.userMembership.role === client_1.Role.TECHNICIAN &&
            existing.assignedToId !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "You can only update work orders assigned to you",
            });
        }
        const workOrder = await (0, work_order_service_1.updateWorkOrderStatus)(req.workshop.id, req.params.workOrderId, status);
        return res.status(200).json({
            success: true,
            message: "Work order status updated successfully",
            data: workOrder,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function deleteWorkOrder(req, res) {
    try {
        await (0, work_order_service_1.deleteWorkOrder)(req.workshop.id, req.params.workOrderId);
        return res.status(200).json({
            success: true,
            message: "Work order deleted successfully",
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
//# sourceMappingURL=work-order.controller.js.map