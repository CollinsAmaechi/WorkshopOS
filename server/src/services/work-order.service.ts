import { Role, Prisma, WorkOrderStatus } from "@prisma/client";
import type {
  CreateWorkOrderInput,
  UpdateWorkOrderInput,
} from "../validations/work-order.validation";
import { prisma } from "../config/database";
import { sendWorkflowEmail } from "./email.service";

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
  workshopId: string
) {
  await validateCustomer(workshopId, input.customerId);
  await validateAssignee(workshopId, input.assignedToId);

  return prisma.workOrder.create({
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

export async function getWorkOrders(
  workshopId: string,
  userId: string,
  role: Role
) {
  const where: Prisma.WorkOrderWhereInput = {
    workshopId,
  };

  // Technicians can see their own jobs and unassigned jobs.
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
  input: UpdateWorkOrderInput
) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      Array<{ id: string; status: WorkOrderStatus }>
    >`
      SELECT "id", "status"
      FROM "WorkOrder"
      WHERE "id" = ${workOrderId}::uuid
        AND "workshopId" = ${workshopId}::uuid
      FOR UPDATE
    `;

    const existing = rows[0];
    if (!existing) {
      throw new WorkOrderServiceError("Work order not found", 404);
    }

    if (
      existing.status === WorkOrderStatus.COMPLETED ||
      existing.status === WorkOrderStatus.CANCELLED
    ) {
      throw new WorkOrderServiceError(
        "Completed or cancelled work orders cannot be edited.",
        409
      );
    }

    if (input.customerId !== undefined) {
      await validateCustomer(workshopId, input.customerId);
    }
    if (input.assignedToId !== undefined) {
      await validateAssignee(workshopId, input.assignedToId);
    }

    return tx.workOrder.update({
      where: { id: workOrderId },
      data: input,
      include: workOrderInclude,
    });
  });
}


export async function updateWorkOrderStatus(
  workshopId: string,
  workOrderId: string,
  status: WorkOrderStatus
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
      allowedCurrentStatuses = [
        WorkOrderStatus.OPEN,
        WorkOrderStatus.IN_PROGRESS,
      ];
      break;
    case WorkOrderStatus.OPEN:
      throw new WorkOrderServiceError(
        "A work order cannot be reopened through this operation",
        409
      );
  }

  await prisma.$transaction(async (tx) => {
    // Lock the parent row before checking tasks. Task mutations acquire the
    // same lock, preventing a new or changed task from racing completion.
    const rows = await tx.$queryRaw<
      Array<{ id: string; status: WorkOrderStatus }>
    >`
      SELECT "id", "status"
      FROM "WorkOrder"
      WHERE "id" = ${workOrderId}::uuid
        AND "workshopId" = ${workshopId}::uuid
      FOR UPDATE
    `;

    const workOrder = rows[0];
    if (!workOrder) {
      throw new WorkOrderServiceError("Work order not found", 404);
    }

    if (!allowedCurrentStatuses.includes(workOrder.status)) {
      throw new WorkOrderServiceError(
        "This status transition is not allowed",
        409
      );
    }

    if (status === WorkOrderStatus.COMPLETED) {
      const incompleteTaskCount = await tx.workOrderTask.count({
        where: {
          workOrderId,
          status: {
            notIn: [WorkOrderStatus.COMPLETED, WorkOrderStatus.CANCELLED],
          },
        },
      });

      if (incompleteTaskCount > 0) {
        throw new WorkOrderServiceError(
          "Complete or cancel all work-order tasks before completing the work order.",
          409
        );
      }
    }

    const result = await tx.workOrder.updateMany({
      where: {
        id: workOrderId,
        workshopId,
        status: { in: allowedCurrentStatuses },
      },
      data: { status },
    });

    if (result.count !== 1) {
      throw new WorkOrderServiceError(
        "This status transition is not allowed",
        409
      );
    }
  });

  const updated = await getWorkOrderById(workshopId, workOrderId);
  if (updated?.customer?.email) {
    try {
      await sendWorkflowEmail({
        to: updated.customer.email,
        subject: `Work order update: ${updated.title}`,
        heading: "Your work order status changed",
        message: `Hello ${updated.customer.name}, the workshop has updated the status of your work order.`,
        details: [
          { label: "Work order", value: updated.title },
          {
            label: "Status",
            value: updated.status.replaceAll("_", " ").toLowerCase(),
          },
        ],
      });
    } catch (error) {
      console.error("Customer work-order notification failed:", error);
    }
  }
  return updated;
}



export async function deleteWorkOrder(
  workshopId: string,
  workOrderId: string
) {
  return prisma.$transaction(async (tx) => {
    const lockedRows = await tx.$queryRaw<
      Array<{ id: string; serviceRequestId: string | null; status: WorkOrderStatus }>
    >`
      SELECT "id", "serviceRequestId", "status"
      FROM "WorkOrder"
      WHERE "id" = ${workOrderId}::uuid
        AND "workshopId" = ${workshopId}::uuid
      FOR UPDATE
    `;
    const existing = lockedRows[0];

    if (!existing) {
      throw new WorkOrderServiceError(
        "Work order not found",
        404
      );
    }

    if (existing.status !== WorkOrderStatus.OPEN) {
      throw new WorkOrderServiceError(
        "Only empty, open work orders can be deleted. Cancel or complete this work order instead.",
        409
      );
    }

    if (existing.serviceRequestId) {
      throw new WorkOrderServiceError(
        "This work order is linked to a customer service request and cannot be deleted. Cancel it instead.",
        409
      );
    }

    const [taskCount, assignmentRequestCount] = await Promise.all([
      tx.workOrderTask.count({ where: { workOrderId } }),
      tx.workOrderAssignmentRequest.count({ where: { workOrderId, workOrder: { workshopId } } }),
    ]);
    if (taskCount > 0 || assignmentRequestCount > 0) {
      throw new WorkOrderServiceError(
        "Work orders with task or assignment history cannot be deleted.",
        409
      );
    }

    const supplyRequestCount = await tx.supplyRequest.count({
      where: { workOrderId, workshopId },
    });
    if (supplyRequestCount > 0) {
      throw new WorkOrderServiceError(
        "This work order has supply request history and cannot be deleted. Cancel it instead.",
        409
      );
    }

    return tx.workOrder.delete({
      where: {
        id: workOrderId,
      },
    });
  });
}
