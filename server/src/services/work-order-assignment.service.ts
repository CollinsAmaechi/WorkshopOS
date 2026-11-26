
import {
  Role,
  TechWorkOrderAssignmentRequestStatus,
  WorkOrderStatus,
  Prisma,
} from "@prisma/client";

import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";
import { getUserEmail, sendWorkflowEmail, sendWorkshopRoleEmail } from "./email.service";

export class AssignmentRequestError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "AssignmentRequestError";
  }
}

// Technician requests an unassigned work order.
export async function requestWorkOrder(
  workshopId: string,
  workOrderId: string,
  userId: string
) {
  const membership = await prisma.workshopMembership.findFirst({
    where: {
      workshopId,
      userId,
      role: Role.TECHNICIAN,
    },
    select: { id: true },
  });

  if (!membership) {
    throw new AssignmentRequestError(
      "Only workshop technicians can request work orders",
      403
    );
  }

  const workOrder = await prisma.workOrder.findFirst({
    where: {
      id: workOrderId,
      workshopId,
    },
    select: {
      id: true,
      title: true,
      assignedToId: true,
      status: true,
    },
  });

  if (!workOrder) {
    throw new AssignmentRequestError("Work order not found", 404);
  }

  if (
    workOrder.assignedToId !== null ||
    workOrder.status !== WorkOrderStatus.OPEN
  ) {
    throw new AssignmentRequestError(
      "This work order is no longer available",
      409
    );
  }

  // Reuse a previous rejected request instead of creating a duplicate.
  const request = await prisma.$transaction(async (tx) => {
  const request = await tx.workOrderAssignmentRequest.upsert({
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
      status: TechWorkOrderAssignmentRequestStatus.PENDING,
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
  await createActivityLog({ workshopId, actorId: userId, action: "REQUESTED", entityType: "WORK_ORDER_ASSIGNMENT_REQUEST", entityId: request.id, summary: "Requested an unassigned work order", metadata: { workOrderId } }, tx);
  return request;
  });

  await sendWorkshopRoleEmail(workshopId, [Role.OWNER, Role.MANAGER], {
    subject: `Technician requested work: ${workOrder.title}`,
    heading: "A technician requested an open work order",
    message: "A technician has requested to take an unassigned work order. Review the request in WorkshopOS.",
    details: [
      { label: "Work order", value: workOrder.title },
      { label: "Status", value: "Awaiting approval" },
    ],
  });
  return request;
}

// Technicians can see only their own requests.
export async function getMyAssignmentRequests(
  workshopId: string,
  userId: string
) {
  return prisma.workOrderAssignmentRequest.findMany({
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
export async function getAssignmentRequests(
  workshopId: string,
  status?: TechWorkOrderAssignmentRequestStatus
) {
  return prisma.workOrderAssignmentRequest.findMany({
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

export async function approveAssignmentRequest(
  workshopId: string,
  requestId: string,
  actorId: string
) {
  const assignedWorkOrder = await prisma.$transaction(async (tx) => {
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
      throw new AssignmentRequestError(
        "Assignment request not found",
        404
      );
    }

    if (
      request.status !==
      TechWorkOrderAssignmentRequestStatus.PENDING
    ) {
      throw new AssignmentRequestError(
        "This request has already been reviewed",
        409
      );
    }

    const membership = await tx.workshopMembership.findFirst({
      where: {
        workshopId,
        userId: request.userId,
        role: Role.TECHNICIAN,
      },
      select: {
        id: true,
      },
    });

    if (!membership) {
      throw new AssignmentRequestError(
        "The requesting technician is no longer eligible",
        409
      );
    }

    // Atomically claim this pending request.
    const claimedRequest =
      await tx.workOrderAssignmentRequest.updateMany({
        where: {
          id: request.id,
          status: TechWorkOrderAssignmentRequestStatus.PENDING,
        },
        data: {
          status: TechWorkOrderAssignmentRequestStatus.APPROVED,
        },
      });

    if (claimedRequest.count === 0) {
      throw new AssignmentRequestError(
        "This request has already been reviewed",
        409
      );
    }

    // Only one technician can win an unassigned work order.
    const assignment = await tx.workOrder.updateMany({
      where: {
        id: request.workOrderId,
        workshopId,
        assignedToId: null,
        status: WorkOrderStatus.OPEN,
      },
      data: {
        assignedToId: request.userId,
      },
    });

    if (assignment.count === 0) {
      throw new AssignmentRequestError(
        "This work order has already been assigned or is no longer available",
        409
      );
    }

    // Reject all remaining pending requests for this work order.
    await tx.workOrderAssignmentRequest.updateMany({
      where: {
        workOrderId: request.workOrderId,
        id: {
          not: request.id,
        },
        status: TechWorkOrderAssignmentRequestStatus.PENDING,
      },
      data: {
        status: TechWorkOrderAssignmentRequestStatus.REJECTED,
      },
    });

    await createActivityLog({ workshopId, actorId, action: "APPROVED", entityType: "WORK_ORDER_ASSIGNMENT_REQUEST", entityId: request.id, summary: "Approved technician work order assignment request", metadata: { workOrderId: request.workOrderId, assignedToId: request.userId } }, tx);
    await createActivityLog({ workshopId, actorId, action: "ASSIGNED", entityType: "WORK_ORDER", entityId: request.workOrderId, summary: "Assigned work order to technician", metadata: { assignedToId: request.userId, assignmentRequestId: request.id } }, tx);
    return tx.workOrder.findFirst({ where: { id: request.workOrderId, workshopId }, select: { id: true, title: true, assignedTo: { select: { id: true, name: true } } } });
  });

  if (assignedWorkOrder?.assignedTo) {
    const technicianEmail = await getUserEmail(assignedWorkOrder.assignedTo.id);
    if (technicianEmail) {
      await sendWorkflowEmail({
        to: technicianEmail,
        subject: `Work order assigned: ${assignedWorkOrder.title}`,
        heading: "Your work order assignment was approved",
        message: "You have been assigned this work order. Sign in to WorkshopOS to review the details and begin work.",
        details: [
          { label: "Work order", value: assignedWorkOrder.title },
          { label: "Status", value: "Open" },
        ],
      });
    }
  }
  return assignedWorkOrder;
}


// OWNER/MANAGER rejects a request.

export async function rejectAssignmentRequest(
  workshopId: string,
  requestId: string,
  actorId: string
) {
  const rejectedRequest = await prisma.$transaction(async (tx) => {
  const request = await tx.workOrderAssignmentRequest.findFirst({
    where: {
      id: requestId,
      workOrder: {
        workshopId,
      },
    },
    select: {
      id: true,
      userId: true,
      status: true,
      workOrder: { select: { title: true } },
    },
  });

  if (!request) {
    throw new AssignmentRequestError(
      "Assignment request not found",
      404
    );
  }

  if (
    request.status !==
    TechWorkOrderAssignmentRequestStatus.PENDING
  ) {
    throw new AssignmentRequestError(
      "This request has already been reviewed",
      409
    );
  }

  const result = await tx.workOrderAssignmentRequest.updateMany({
    where: {
      id: requestId,
      status: TechWorkOrderAssignmentRequestStatus.PENDING,
    },
    data: {
      status: TechWorkOrderAssignmentRequestStatus.REJECTED,
    },
  });

  if (result.count === 0) {
    throw new AssignmentRequestError(
      "This request has already been reviewed",
      409
    );
  }

  await createActivityLog({ workshopId, actorId, action: "REJECTED", entityType: "WORK_ORDER_ASSIGNMENT_REQUEST", entityId: request.id, summary: "Rejected technician work order assignment request" }, tx);
  return { result, userId: request.userId, title: request.workOrder.title };
  });

  const technicianEmail = await getUserEmail(rejectedRequest.userId);
  if (technicianEmail) {
    await sendWorkflowEmail({
      to: technicianEmail,
      subject: `Work order request declined: ${rejectedRequest.title}`,
      heading: "Your work order request was declined",
      message: "Your request to take this work order was not approved. You can check WorkshopOS for other available work.",
      details: [
        { label: "Work order", value: rejectedRequest.title },
        { label: "Decision", value: "Rejected" },
      ],
    });
  }
  return rejectedRequest.result;
}
