"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AssignmentRequestError = void 0;
exports.requestWorkOrder = requestWorkOrder;
exports.getMyAssignmentRequests = getMyAssignmentRequests;
exports.getAssignmentRequests = getAssignmentRequests;
exports.approveAssignmentRequest = approveAssignmentRequest;
exports.rejectAssignmentRequest = rejectAssignmentRequest;
const client_1 = require("@prisma/client");
const database_1 = require("../config/database");
class AssignmentRequestError extends Error {
    statusCode;
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = "AssignmentRequestError";
    }
}
exports.AssignmentRequestError = AssignmentRequestError;
// Technician requests an unassigned work order.
async function requestWorkOrder(workshopId, workOrderId, userId) {
    const membership = await database_1.prisma.workshopMembership.findFirst({
        where: {
            workshopId,
            userId,
            role: client_1.Role.TECHNICIAN,
        },
        select: { id: true },
    });
    if (!membership) {
        throw new AssignmentRequestError("Only workshop technicians can request work orders", 403);
    }
    const workOrder = await database_1.prisma.workOrder.findFirst({
        where: {
            id: workOrderId,
            workshopId,
        },
        select: {
            id: true,
            assignedToId: true,
            status: true,
        },
    });
    if (!workOrder) {
        throw new AssignmentRequestError("Work order not found", 404);
    }
    if (workOrder.assignedToId !== null ||
        workOrder.status !== client_1.WorkOrderStatus.OPEN) {
        throw new AssignmentRequestError("This work order is no longer available", 409);
    }
    // Reuse a previous rejected request instead of creating a duplicate.
    return database_1.prisma.workOrderAssignmentRequest.upsert({
        where: {
            workOrderId_userId: {
                workOrderId,
                userId,
            },
        },
        create: {
            workOrderId,
            userId,
        },
        update: {
            status: client_1.TechWorkOrderAssignmentRequestStatus.PENDING,
        },
        select: {
            id: true,
            workOrderId: true,
            userId: true,
            status: true,
            createdAt: true,
            updatedAt: true,
        },
    });
}
// Technicians can see only their own requests.
async function getMyAssignmentRequests(workshopId, userId) {
    return database_1.prisma.workOrderAssignmentRequest.findMany({
        where: {
            userId,
            workOrder: {
                workshopId,
            },
        },
        include: {
            workOrder: {
                select: {
                    id: true,
                    title: true,
                    priority: true,
                    status: true,
                    assignedToId: true,
                },
            },
        },
        orderBy: {
            createdAt: "desc",
        },
    });
}
// OWNER/MANAGER can review all requests in their workshop.
async function getAssignmentRequests(workshopId, status) {
    return database_1.prisma.workOrderAssignmentRequest.findMany({
        where: {
            ...(status ? { status } : {}),
            workOrder: {
                workshopId,
            },
        },
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
            },
            workOrder: {
                select: {
                    id: true,
                    title: true,
                    priority: true,
                    status: true,
                    assignedToId: true,
                },
            },
        },
        orderBy: {
            createdAt: "asc",
        },
    });
}
// OWNER/MANAGER approves a technician's request.
async function approveAssignmentRequest(workshopId, requestId) {
    return database_1.prisma.$transaction(async (tx) => {
        const request = await tx.workOrderAssignmentRequest.findFirst({
            where: {
                id: requestId,
                workOrder: {
                    workshopId,
                },
            },
            select: {
                id: true,
                workOrderId: true,
                userId: true,
                status: true,
            },
        });
        if (!request) {
            throw new AssignmentRequestError("Assignment request not found", 404);
        }
        if (request.status !==
            client_1.TechWorkOrderAssignmentRequestStatus.PENDING) {
            throw new AssignmentRequestError("This request has already been reviewed", 409);
        }
        const membership = await tx.workshopMembership.findFirst({
            where: {
                workshopId,
                userId: request.userId,
                role: client_1.Role.TECHNICIAN,
            },
            select: {
                id: true,
            },
        });
        if (!membership) {
            throw new AssignmentRequestError("The requesting technician is no longer eligible", 409);
        }
        // Atomically claim this pending request.
        const claimedRequest = await tx.workOrderAssignmentRequest.updateMany({
            where: {
                id: request.id,
                status: client_1.TechWorkOrderAssignmentRequestStatus.PENDING,
            },
            data: {
                status: client_1.TechWorkOrderAssignmentRequestStatus.APPROVED,
            },
        });
        if (claimedRequest.count === 0) {
            throw new AssignmentRequestError("This request has already been reviewed", 409);
        }
        // Only one technician can win an unassigned work order.
        const assignment = await tx.workOrder.updateMany({
            where: {
                id: request.workOrderId,
                workshopId,
                assignedToId: null,
                status: client_1.WorkOrderStatus.OPEN,
            },
            data: {
                assignedToId: request.userId,
            },
        });
        if (assignment.count === 0) {
            throw new AssignmentRequestError("This work order has already been assigned or is no longer available", 409);
        }
        // Reject all remaining pending requests for this work order.
        await tx.workOrderAssignmentRequest.updateMany({
            where: {
                workOrderId: request.workOrderId,
                id: {
                    not: request.id,
                },
                status: client_1.TechWorkOrderAssignmentRequestStatus.PENDING,
            },
            data: {
                status: client_1.TechWorkOrderAssignmentRequestStatus.REJECTED,
            },
        });
        return tx.workOrder.findFirst({
            where: {
                id: request.workOrderId,
                workshopId,
            },
            include: {
                assignedTo: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });
    });
}
// OWNER/MANAGER rejects a request.
async function rejectAssignmentRequest(workshopId, requestId) {
    const request = await database_1.prisma.workOrderAssignmentRequest.findFirst({
        where: {
            id: requestId,
            workOrder: {
                workshopId,
            },
        },
        select: {
            id: true,
            status: true,
        },
    });
    if (!request) {
        throw new AssignmentRequestError("Assignment request not found", 404);
    }
    if (request.status !==
        client_1.TechWorkOrderAssignmentRequestStatus.PENDING) {
        throw new AssignmentRequestError("This request has already been reviewed", 409);
    }
    const result = await database_1.prisma.workOrderAssignmentRequest.updateMany({
        where: {
            id: requestId,
            status: client_1.TechWorkOrderAssignmentRequestStatus.PENDING,
        },
        data: {
            status: client_1.TechWorkOrderAssignmentRequestStatus.REJECTED,
        },
    });
    if (result.count === 0) {
        throw new AssignmentRequestError("This request has already been reviewed", 409);
    }
    return result;
}
//# sourceMappingURL=work-order-assignment.service.js.map