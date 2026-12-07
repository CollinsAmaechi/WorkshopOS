import {
  Role,
  Prisma,
  WorkOrderStatus,
  TechWorkOrderAssignmentRequestStatus,
} from "@prisma/client";
import type {
  CreateWorkOrderInput,
  UpdateWorkOrderInput,
} from "../validations/work-order.validation";
import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";
import { getUserEmail, getWorkshopRoleEmails, sendWorkflowEmail } from "./email.service";

export class WorkOrderServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "WorkOrderServiceError";
  }
}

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
} satisfies Prisma.WorkOrderInclude;

async function validateCustomer(
  workshopId: string,
  customerId?: string | null
) {
  if (!customerId) return;

  const customer = await prisma.customer.findFirst({
    where: {
      id: customerId,
      workshopId,
    },
    select: { id: true },
  });

  if (!customer) {
    throw new WorkOrderServiceError(
      "Customer not found in this workshop",
      400
    );
  }
}

async function validateAssignee(
  workshopId: string,
  assignedToId?: string | null
) {
  if (!assignedToId) return;

  const membership = await prisma.workshopMembership.findFirst({
    where: {
      workshopId,
      userId: assignedToId,
      role: {
        in: [Role.OWNER, Role.MANAGER, Role.TECHNICIAN],
      },
    },
    select: { id: true },
  });

  if (!membership) {
    throw new WorkOrderServiceError(
      "Assigned user is not an eligible workshop member",
      400
    );
  }
}

export async function createWorkOrder(
  input: CreateWorkOrderInput,
  workshopId: string,
  actorId: string
) {
  await validateCustomer(workshopId, input.customerId);
  await validateAssignee(workshopId, input.assignedToId);

  const workOrder = await prisma.$transaction(async (tx) => {
    const workOrder = await tx.workOrder.create({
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

    await createActivityLog(
      {
        workshopId,
        actorId,
        action: "CREATED",
        entityType: "WORK_ORDER",
        entityId: workOrder.id,
        summary: `Created work order: ${workOrder.title}`,
      },
      tx
    );

    return workOrder;
  });

  if (workOrder.assignedToId) {
    const technicianEmail = await getUserEmail(workOrder.assignedToId);
    if (technicianEmail) {
      await sendWorkflowEmail({
        to: technicianEmail,
        subject: `Work order assigned: ${workOrder.title}`,
        heading: "A work order has been assigned to you",
        message: "You have been assigned a new work order. Sign in to WorkshopOS to review the details.",
        details: [
          { label: "Work order", value: workOrder.title },
          { label: "Status", value: workOrder.status },
        ],
      });
    }
  }
  return workOrder;
}

export async function getWorkOrders(
  workshopId: string,
  userId: string,
  role: Role
) {
  const where: Prisma.WorkOrderWhereInput = {
    workshopId,
  };

  if (role === Role.TECHNICIAN) {
    where.OR = [
      { assignedToId: userId },
      { assignedToId: null },
    ];
  }

  return prisma.workOrder.findMany({
    where,
    include: workOrderInclude,
    orderBy: [
      { priority: "desc" },
      { createdAt: "desc" },
    ],
  });
}

export async function getWorkOrderById(
  workshopId: string,
  workOrderId: string
) {
  return prisma.workOrder.findFirst({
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

export async function updateWorkOrder(
  workshopId: string,
  workOrderId: string,
  input: UpdateWorkOrderInput,
  actorId: string
) {
  if (input.customerId !== undefined) {
    await validateCustomer(workshopId, input.customerId);
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workOrder.findFirst({
      where: { id: workOrderId, workshopId },
      select: { id: true },
    });

    if (!existing) {
      throw new WorkOrderServiceError("Work order not found", 404);
    }

    const workOrder = await tx.workOrder.update({
      where: { id: workOrderId },
      data: input,
      include: workOrderInclude,
    });

    await createActivityLog({
      workshopId,
      actorId,
      action: "UPDATED",
      entityType: "WORK_ORDER",
      entityId: workOrder.id,
      summary: `Updated work order: ${workOrder.title}`,
    }, tx);

    return workOrder;
  });
}

export async function updateWorkOrderStatus(
  workshopId: string,
  workOrderId: string,
  status: WorkOrderStatus,
  actorId: string
) {
  let allowedCurrentStatuses: WorkOrderStatus[];

  switch (status) {
    case WorkOrderStatus.IN_PROGRESS:
      allowedCurrentStatuses = [WorkOrderStatus.OPEN];
      break;
    case WorkOrderStatus.COMPLETED:
      allowedCurrentStatuses = [WorkOrderStatus.IN_PROGRESS];
      break;
    case WorkOrderStatus.CANCELLED:
      allowedCurrentStatuses = [WorkOrderStatus.OPEN, WorkOrderStatus.IN_PROGRESS];
      break;
    case WorkOrderStatus.OPEN:
      throw new WorkOrderServiceError("A work order cannot be reopened through this operation", 409);
  }

  const workOrder = await prisma.$transaction(async (tx) => {
    const result = await tx.workOrder.updateMany({
      where: { id: workOrderId, workshopId, status: { in: allowedCurrentStatuses } },
      data: { status },
    });

    if (result.count === 0) {
      const existing = await tx.workOrder.findFirst({
        where: { id: workOrderId, workshopId },
        select: { id: true },
      });
      if (!existing) throw new WorkOrderServiceError("Work order not found", 404);
      throw new WorkOrderServiceError("This status transition is not allowed", 409);
    }

    // A finished or cancelled order can no longer be claimed, so close any
    // technician requests still waiting on it.
    if (status === WorkOrderStatus.COMPLETED || status === WorkOrderStatus.CANCELLED) {
      await tx.workOrderAssignmentRequest.updateMany({
        where: { workOrderId, status: TechWorkOrderAssignmentRequestStatus.PENDING },
        data: { status: TechWorkOrderAssignmentRequestStatus.REJECTED },
      });
    }

    const updated = await tx.workOrder.findFirst({
      where: { id: workOrderId, workshopId },
      include: {
        ...workOrderInclude,
        tasks: {
          include: { assignedTo: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!updated) throw new WorkOrderServiceError("Work order not found", 404);

    await createActivityLog({
      workshopId,
      actorId,
      action: "STATUS_CHANGED",
      entityType: "WORK_ORDER",
      entityId: updated.id,
      summary: `Changed work order "${updated.title}" status to ${status}`,
      metadata: { newStatus: status },
    }, tx);

    return updated;
  });

  const customerProfile = workOrder.customerId
    ? await prisma.customer.findUnique({
        where: { id: workOrder.customerId },
        select: { userId: true },
      })
    : null;
  const customerEmail = customerProfile?.userId
    ? await getUserEmail(customerProfile.userId)
    : workOrder.customer?.email ?? null;
  const roleEmails = status === WorkOrderStatus.COMPLETED
    ? await getWorkshopRoleEmails(workshopId, [Role.OWNER, Role.MANAGER, Role.TECHNICIAN, Role.STOREKEEPER])
    : [];
  const technicianEmail = status === WorkOrderStatus.COMPLETED && workOrder.assignedToId
    ? await getUserEmail(workOrder.assignedToId)
    : null;
  const recipients = [...new Set([
    customerEmail,
    ...(status === WorkOrderStatus.COMPLETED ? roleEmails : []),
    technicianEmail,
  ].filter((email): email is string => Boolean(email)))];

  if (recipients.length > 0) {
    await sendWorkflowEmail({
      to: recipients,
      subject: status === WorkOrderStatus.COMPLETED
        ? `Work completed: ${workOrder.title}`
        : `Work order update: ${workOrder.title}`,
      heading: status === WorkOrderStatus.COMPLETED
        ? "The work order has been completed"
        : "Your work order status has changed",
      message: status === WorkOrderStatus.COMPLETED
        ? "The technician has marked this work order as completed."
        : `The work order status is now ${status.replace("_", " ").toLowerCase()}.`,
      details: [
        { label: "Work order", value: workOrder.title },
        { label: "Status", value: status.replace("_", " ") },
      ],
    });
  }

  return workOrder;
}

export async function deleteWorkOrder(
  workshopId: string,
  workOrderId: string,
  actorId: string
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.workOrder.findFirst({
      where: {
        id: workOrderId,
        workshopId,
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (!existing) {
      throw new WorkOrderServiceError(
        "Work order not found",
        404
      );
    }

    // Supply requests reference the work order and carry stock/audit history,
    // so they must be resolved first instead of failing on a foreign key.
    const supplyRequestCount = await tx.supplyRequest.count({
      where: { workOrderId, workshopId },
    });
    if (supplyRequestCount > 0) {
      throw new WorkOrderServiceError(
        "This work order has supply requests and cannot be deleted. Cancel it instead.",
        409
      );
    }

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

    const deletedWorkOrder = await tx.workOrder.delete({
      where: {
        id: workOrderId,
      },
    });

    await createActivityLog(
      {
        workshopId,
        actorId,
        action: "DELETED",
        entityType: "WORK_ORDER",
        entityId: deletedWorkOrder.id,
        summary: `Deleted work order: ${existing.title}`,
      },
      tx
    );

    return deletedWorkOrder;
  });
}


/**
 * Assign, reassign or clear the assignee of an unfinished work order.
 * Pending technician requests are closed because the decision is now made.
 */
export async function reassignWorkOrder(
  workshopId: string,
  workOrderId: string,
  assignedToId: string | null,
  actorId: string
) {
  await validateAssignee(workshopId, assignedToId);

  return prisma.$transaction(async (tx) => {
    const result = await tx.workOrder.updateMany({
      where: {
        id: workOrderId,
        workshopId,
        status: { in: [WorkOrderStatus.OPEN, WorkOrderStatus.IN_PROGRESS] },
      },
      data: { assignedToId },
    });

    if (result.count === 0) {
      const existing = await tx.workOrder.findFirst({
        where: { id: workOrderId, workshopId },
        select: { id: true },
      });
      if (!existing) throw new WorkOrderServiceError("Work order not found", 404);
      throw new WorkOrderServiceError(
        "Only open or in-progress work orders can be reassigned",
        409
      );
    }

    await tx.workOrderAssignmentRequest.updateMany({
      where: {
        workOrderId,
        status: TechWorkOrderAssignmentRequestStatus.PENDING,
      },
      data: { status: TechWorkOrderAssignmentRequestStatus.REJECTED },
    });

    const updated = await tx.workOrder.findFirst({
      where: { id: workOrderId, workshopId },
      include: workOrderInclude,
    });
    if (!updated) throw new WorkOrderServiceError("Work order not found", 404);

    await createActivityLog(
      {
        workshopId,
        actorId,
        action: "ASSIGNEE_CHANGED",
        entityType: "WORK_ORDER",
        entityId: updated.id,
        summary: assignedToId
          ? `Assigned work order "${updated.title}" to ${updated.assignedTo?.name ?? "a team member"}`
          : `Unassigned work order "${updated.title}"`,
        metadata: { assignedToId },
      },
      tx
    );

    return updated;
  });
}
