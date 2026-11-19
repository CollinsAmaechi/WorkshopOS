"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkOrderServiceError = void 0;
exports.createWorkOrder = createWorkOrder;
exports.getWorkOrders = getWorkOrders;
exports.getWorkOrderById = getWorkOrderById;
exports.updateWorkOrder = updateWorkOrder;
exports.updateWorkOrderStatus = updateWorkOrderStatus;
exports.deleteWorkOrder = deleteWorkOrder;
const client_1 = require("@prisma/client");
const database_1 = require("../config/database");
class WorkOrderServiceError extends Error {
    statusCode;
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = "WorkOrderServiceError";
    }
}
exports.WorkOrderServiceError = WorkOrderServiceError;
const workOrderInclude = {
    customer: {
        select: {
            id: true,
            name: true,
            phone: true,
            email: true,
        },
    },
    assignedTo: {
        select: {
            id: true,
            name: true,
        },
    },
    _count: {
        select: {
            tasks: true,
        },
    },
};
async function validateCustomer(workshopId, customerId) {
    if (!customerId)
        return;
    const customer = await database_1.prisma.customer.findFirst({
        where: {
            id: customerId,
            workshopId,
        },
        select: { id: true },
    });
    if (!customer) {
        throw new WorkOrderServiceError("Customer not found in this workshop", 400);
    }
}
async function validateAssignee(workshopId, assignedToId) {
    if (!assignedToId)
        return;
    const membership = await database_1.prisma.workshopMembership.findFirst({
        where: {
            workshopId,
            userId: assignedToId,
            role: {
                in: [client_1.Role.OWNER, client_1.Role.MANAGER, client_1.Role.TECHNICIAN],
            },
        },
        select: { id: true },
    });
    if (!membership) {
        throw new WorkOrderServiceError("Assigned user is not an eligible workshop member", 400);
    }
}
async function createWorkOrder(input, workshopId) {
    await validateCustomer(workshopId, input.customerId);
    await validateAssignee(workshopId, input.assignedToId);
    return database_1.prisma.workOrder.create({
        data: {
            workshopId,
            title: input.title,
            description: input.description ?? null,
            customerId: input.customerId ?? null,
            assignedToId: input.assignedToId ?? null,
            priority: input.priority,
            dueDate: input.dueDate ?? null,
        },
        include: workOrderInclude,
    });
}
async function getWorkOrders(workshopId, userId, role) {
    const where = {
        workshopId,
    };
    // Technicians can see their own jobs and unassigned jobs.
    if (role === client_1.Role.TECHNICIAN) {
        where.OR = [
            { assignedToId: userId },
            { assignedToId: null },
        ];
    }
    return database_1.prisma.workOrder.findMany({
        where,
        include: workOrderInclude,
        orderBy: [
            { priority: "desc" },
            { createdAt: "desc" },
        ],
    });
}
async function getWorkOrderById(workshopId, workOrderId) {
    return database_1.prisma.workOrder.findFirst({
        where: {
            id: workOrderId,
            workshopId,
        },
        include: {
            ...workOrderInclude,
            tasks: {
                include: {
                    assignedTo: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
                orderBy: {
                    createdAt: "asc",
                },
            },
        },
    });
}
async function updateWorkOrder(workshopId, workOrderId, input) {
    const existing = await database_1.prisma.workOrder.findFirst({
        where: {
            id: workOrderId,
            workshopId,
        },
        select: { id: true },
    });
    if (!existing) {
        throw new WorkOrderServiceError("Work order not found", 404);
    }
    if (input.customerId !== undefined) {
        await validateCustomer(workshopId, input.customerId);
    }
    return database_1.prisma.workOrder.update({
        where: {
            id: workOrderId,
        },
        data: input,
        include: workOrderInclude,
    });
}
async function updateWorkOrderStatus(workshopId, workOrderId, status) {
    let allowedCurrentStatuses;
    switch (status) {
        case client_1.WorkOrderStatus.IN_PROGRESS:
            allowedCurrentStatuses = [client_1.WorkOrderStatus.OPEN];
            break;
        case client_1.WorkOrderStatus.COMPLETED:
            allowedCurrentStatuses = [client_1.WorkOrderStatus.IN_PROGRESS];
            break;
        case client_1.WorkOrderStatus.CANCELLED:
            allowedCurrentStatuses = [
                client_1.WorkOrderStatus.OPEN,
                client_1.WorkOrderStatus.IN_PROGRESS,
            ];
            break;
        case client_1.WorkOrderStatus.OPEN:
            throw new WorkOrderServiceError("A work order cannot be reopened through this operation", 409);
    }
    const result = await database_1.prisma.workOrder.updateMany({
        where: {
            id: workOrderId,
            workshopId,
            status: {
                in: allowedCurrentStatuses,
            },
        },
        data: { status },
    });
    if (result.count === 0) {
        const existing = await database_1.prisma.workOrder.findFirst({
            where: {
                id: workOrderId,
                workshopId,
            },
            select: {
                id: true,
            },
        });
        if (!existing) {
            throw new WorkOrderServiceError("Work order not found", 404);
        }
        throw new WorkOrderServiceError("This status transition is not allowed", 409);
    }
    return getWorkOrderById(workshopId, workOrderId);
}
async function deleteWorkOrder(workshopId, workOrderId) {
    return database_1.prisma.$transaction(async (tx) => {
        const existing = await tx.workOrder.findFirst({
            where: {
                id: workOrderId,
                workshopId,
            },
            select: {
                id: true,
            },
        });
        if (!existing) {
            throw new WorkOrderServiceError("Work order not found", 404);
        }
        // Delete dependent records before deleting the work order.
        await tx.workOrderAssignmentRequest.deleteMany({
            where: {
                workOrderId,
            },
        });
        await tx.workOrderTask.deleteMany({
            where: {
                workOrderId,
            },
        });
        return tx.workOrder.delete({
            where: {
                id: workOrderId,
            },
        });
    });
}
//# sourceMappingURL=work-order.service.js.map