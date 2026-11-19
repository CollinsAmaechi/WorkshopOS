"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestWorkOrder = requestWorkOrder;
exports.getMyAssignmentRequests = getMyAssignmentRequests;
exports.getAssignmentRequests = getAssignmentRequests;
exports.approveAssignmentRequest = approveAssignmentRequest;
exports.rejectAssignmentRequest = rejectAssignmentRequest;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const work_order_assignment_service_1 = require("../services/work-order-assignment.service");
function handleError(error, res) {
    if (error instanceof zod_1.ZodError) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: error.issues,
        });
    }
    if (error instanceof work_order_assignment_service_1.AssignmentRequestError) {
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
    }
    console.error("Assignment request controller error:", error);
    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
}
// POST: Technician requests to work on a work order.
async function requestWorkOrder(req, res) {
    try {
        const request = await (0, work_order_assignment_service_1.requestWorkOrder)(req.workshop.id, req.params.workOrderId, req.user.id);
        return res.status(201).json({
            success: true,
            message: "Work order assignment requested successfully",
            data: request,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
// GET: Technician views their own requests.
async function getMyAssignmentRequests(req, res) {
    try {
        const requests = await (0, work_order_assignment_service_1.getMyAssignmentRequests)(req.workshop.id, req.user.id);
        return res.status(200).json({
            success: true,
            message: "Your assignment requests retrieved successfully",
            data: requests,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
// GET: OWNER/MANAGER views workshop assignment requests.
async function getAssignmentRequests(req, res) {
    try {
        const status = req.query.status;
        if (status !== undefined &&
            (typeof status !== "string" ||
                !Object.values(client_1.TechWorkOrderAssignmentRequestStatus).includes(status))) {
            return res.status(400).json({
                success: false,
                message: "Invalid assignment request status",
            });
        }
        const requests = await (0, work_order_assignment_service_1.getAssignmentRequests)(req.workshop.id, status);
        return res.status(200).json({
            success: true,
            message: "Assignment requests retrieved successfully",
            data: requests,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
// PATCH: OWNER/MANAGER approves a request.
async function approveAssignmentRequest(req, res) {
    try {
        const workOrder = await (0, work_order_assignment_service_1.approveAssignmentRequest)(req.workshop.id, req.params.requestId);
        return res.status(200).json({
            success: true,
            message: "Assignment request approved successfully",
            data: workOrder,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
// PATCH: OWNER/MANAGER rejects a request.
async function rejectAssignmentRequest(req, res) {
    try {
        await (0, work_order_assignment_service_1.rejectAssignmentRequest)(req.workshop.id, req.params.requestId);
        return res.status(200).json({
            success: true,
            message: "Assignment request rejected successfully",
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
//# sourceMappingURL=work-order-assignment.controller.js.map