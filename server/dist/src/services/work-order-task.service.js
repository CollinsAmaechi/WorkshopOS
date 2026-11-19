"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkOrderTaskServiceError = void 0;
exports.createWorkOrderTask = createWorkOrderTask;
exports.getWorkOrderTasks = getWorkOrderTasks;
exports.getWorkOrderTaskById = getWorkOrderTaskById;
exports.updateWorkOrderTask = updateWorkOrderTask;
exports.updateWorkOrderTaskStatus = updateWorkOrderTaskStatus;
exports.deleteWorkOrderTask = deleteWorkOrderTask;
const database_1 = require("../config/database");
class WorkOrderTaskServiceError extends Error {
    statusCode;
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = "WorkOrderTaskServiceError";
    }
}
exports.WorkOrderTaskServiceError = WorkOrderTaskServiceError;
const taskInclude = {
    assignedTo: {
        select: {
            id: true,
            name: true,
        },
    },
};
async function validateParentWorkOrder(workshopId, workOrderId, userId, role) {
    const workOrder = await database_1.prisma.workOrder.findFirst({
        where: {
            id: workOrderId,
            workshopId,
        },
        select: {
            id: true,
            assignedToId: true,
        },
    });
    if (!workOrder) {
        throw new WorkOrderTaskServiceError("Work order not found", 404);
    }
    // Technicians cannot access another technician's work order.
    if (role === "TECHNICIAN" &&
        workOrder.assignedToId !== null &&
        workOrder.assignedToId !== userId) {
        throw new WorkOrderTaskServiceError("Work order not found", 404);
    }
    return workOrder;
}
async function validateTaskAssignee(workshopId, assignedToId) {
    if (assignedToId === undefined || assignedToId === null) {
        return;
    }
    const membership = await database_1.prisma.workshopMembership.findFirst({
        where: {
            workshopId,
            userId: assignedToId,
            role: {
                in: ["OWNER", "MANAGER", "TECHNICIAN"],
            },
        },
    });
    if (!membership) {
        throw new WorkOrderTaskServiceError("Assigned user must be an eligible member of this workshop", 400);
    }
}
async function createWorkOrderTask(input, workshopId, workOrderId) {
    await validateParentWorkOrder(workshopId, workOrderId, "", "MANAGER");
    await validateTaskAssignee(workshopId, input.assignedToId);
    return database_1.prisma.workOrderTask.create({
        data: {
            workOrderId,
            title: input.title,
            description: input.description ?? null,
            assignedToId: input.assignedToId ?? null,
            dueDate: input.dueDate ?? null,
        },
        include: taskInclude,
    });
}
async function getWorkOrderTasks(workshopId, workOrderId, userId, role) {
    await validateParentWorkOrder(workshopId, workOrderId, userId, role);
    return database_1.prisma.workOrderTask.findMany({
        where: {
            workOrderId,
            ...(role === "TECHNICIAN"
                ? {
                    OR: [
                        { assignedToId: userId },
                        { assignedToId: null },
                    ],
                }
                : {}),
        },
        include: taskInclude,
        orderBy: {
            createdAt: "desc",
        },
    });
}
async function getWorkOrderTaskById(workshopId, workOrderId, taskId, userId, role) {
    await validateParentWorkOrder(workshopId, workOrderId, userId, role);
    const task = await database_1.prisma.workOrderTask.findFirst({
        where: {
            id: taskId,
            workOrderId,
            workOrder: {
                workshopId,
            },
            ...(role === "TECHNICIAN"
                ? {
                    OR: [
                        { assignedToId: userId },
                        { assignedToId: null },
                    ],
                }
                : {}),
        },
        include: taskInclude,
    });
    if (!task) {
        throw new WorkOrderTaskServiceError("Task not found", 404);
    }
    return task;
}
async function updateWorkOrderTask(input, workshopId, workOrderId, taskId) {
    await validateParentWorkOrder(workshopId, workOrderId, "", "MANAGER");
    const existingTask = await database_1.prisma.workOrderTask.findFirst({
        where: {
            id: taskId,
            workOrderId,
            workOrder: {
                workshopId,
            },
        },
        select: {
            id: true,
        },
    });
    if (!existingTask) {
        throw new WorkOrderTaskServiceError("Task not found", 404);
    }
    await validateTaskAssignee(workshopId, input.assignedToId);
    const data = {};
    if (input.title !== undefined)
        data.title = input.title;
    if (input.description !== undefined)
        data.description = input.description;
    if (input.assignedToId !== undefined)
        data.assignedToId = input.assignedToId;
    if (input.dueDate !== undefined)
        data.dueDate = input.dueDate;
    return database_1.prisma.workOrderTask.update({
        where: {
            id: taskId,
        },
        data,
        include: taskInclude,
    });
}
async function updateWorkOrderTaskStatus(workshopId, workOrderId, taskId, userId, role, status) {
    await validateParentWorkOrder(workshopId, workOrderId, userId, role);
    const task = await database_1.prisma.workOrderTask.findFirst({
        where: {
            id: taskId,
            workOrderId,
            workOrder: {
                workshopId,
            },
        },
    });
    if (!task) {
        throw new WorkOrderTaskServiceError("Task not found", 404);
    }
    if (role === "TECHNICIAN" && task.assignedToId !== userId) {
        throw new WorkOrderTaskServiceError("You can only update tasks assigned to you", 403);
    }
    const allowedCurrentStatuses = status === "IN_PROGRESS"
        ? ["OPEN"]
        : status === "COMPLETED"
            ? ["IN_PROGRESS"]
            : status === "CANCELLED"
                ? ["OPEN", "IN_PROGRESS"]
                : [];
    if (allowedCurrentStatuses.length === 0) {
        throw new WorkOrderTaskServiceError("A task cannot be reopened through this operation", 409);
    }
    const result = await database_1.prisma.workOrderTask.updateMany({
        where: {
            id: taskId,
            workOrderId,
            workOrder: {
                workshopId,
            },
            status: {
                in: allowedCurrentStatuses,
            },
        },
        data: {
            status,
        },
    });
    if (result.count === 0) {
        throw new WorkOrderTaskServiceError("Invalid task status transition", 409);
    }
    return database_1.prisma.workOrderTask.findUnique({
        where: {
            id: taskId,
        },
        include: taskInclude,
    });
}
async function deleteWorkOrderTask(workshopId, workOrderId, taskId) {
    await validateParentWorkOrder(workshopId, workOrderId, "", "MANAGER");
    const task = await database_1.prisma.workOrderTask.findFirst({
        where: {
            id: taskId,
            workOrderId,
            workOrder: {
                workshopId,
            },
        },
        select: {
            id: true,
        },
    });
    if (!task) {
        throw new WorkOrderTaskServiceError("Task not found", 404);
    }
    return database_1.prisma.workOrderTask.delete({
        where: {
            id: taskId,
        },
    });
}
//# sourceMappingURL=work-order-task.service.js.map