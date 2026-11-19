"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWorkOrderTask = createWorkOrderTask;
exports.getWorkOrderTasks = getWorkOrderTasks;
exports.getWorkOrderTaskById = getWorkOrderTaskById;
exports.updateWorkOrderTask = updateWorkOrderTask;
exports.updateWorkOrderTaskStatus = updateWorkOrderTaskStatus;
exports.deleteWorkOrderTask = deleteWorkOrderTask;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const work_order_task_validation_1 = require("../validations/work-order-task.validation");
const work_order_task_service_1 = require("../services/work-order-task.service");
function handleError(error, res) {
    if (error instanceof zod_1.ZodError) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: error.issues,
        });
    }
    if (error instanceof work_order_task_service_1.WorkOrderTaskServiceError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                message: "This record already exists",
            });
        }
        if (error.code === "P2003") {
            return res.status(400).json({
                success: false,
                message: "Referenced record was not found",
            });
        }
    }
    console.error("Work order task error:", error);
    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
}
async function createWorkOrderTask(req, res) {
    try {
        const input = work_order_task_validation_1.createWorkOrderTaskSchema.parse(req.body);
        const task = await (0, work_order_task_service_1.createWorkOrderTask)(input, req.workshop.id, req.params.workOrderId);
        return res.status(201).json({
            success: true,
            message: "Task created successfully",
            data: task,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
async function getWorkOrderTasks(req, res) {
    try {
        const tasks = await (0, work_order_task_service_1.getWorkOrderTasks)(req.workshop.id, req.params.workOrderId, req.user.id, req.userMembership.role);
        return res.status(200).json({
            success: true,
            data: tasks,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
async function getWorkOrderTaskById(req, res) {
    try {
        const task = await (0, work_order_task_service_1.getWorkOrderTaskById)(req.workshop.id, req.params.workOrderId, req.params.taskId, req.user.id, req.userMembership.role);
        return res.status(200).json({
            success: true,
            data: task,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
async function updateWorkOrderTask(req, res) {
    try {
        const input = work_order_task_validation_1.updateWorkOrderTaskSchema.parse(req.body);
        const task = await (0, work_order_task_service_1.updateWorkOrderTask)(input, req.workshop.id, req.params.workOrderId, req.params.taskId);
        return res.status(200).json({
            success: true,
            message: "Task updated successfully",
            data: task,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
async function updateWorkOrderTaskStatus(req, res) {
    try {
        const { status } = work_order_task_validation_1.updateWorkOrderTaskStatusSchema.parse(req.body);
        const task = await (0, work_order_task_service_1.updateWorkOrderTaskStatus)(req.workshop.id, req.params.workOrderId, req.params.taskId, req.user.id, req.userMembership.role, status);
        return res.status(200).json({
            success: true,
            message: "Task status updated successfully",
            data: task,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
async function deleteWorkOrderTask(req, res) {
    try {
        const result = await (0, work_order_task_service_1.deleteWorkOrderTask)(req.workshop.id, req.params.workOrderId, req.params.taskId);
        return res.status(200).json({
            success: true,
            ...result,
        });
    }
    catch (error) {
        return handleError(error, res);
    }
}
//# sourceMappingURL=work-order-task.controller.js.map