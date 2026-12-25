import { Prisma, Role, WorkOrderStatus } from "@prisma/client";
import { prisma } from "../config/database";
import type {
  CreateWorkOrderTaskInput,
  UpdateWorkOrderTaskInput,
} from "../validations/work-order-task.validation";

export class WorkOrderTaskServiceError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "WorkOrderTaskServiceError";
  }
}

const taskInclude = {
  assignedTo: {
    select: {
      id: true,
      name: true,
    },
  },
};

type MembershipReader = Pick<typeof prisma, "workshopMembership">;

async function validateParentWorkOrder(
  workshopId: string,
  workOrderId: string,
  userId: string,
  role: Role,
  requireActive = false
) {
  const workOrder = await prisma.workOrder.findFirst({
    where: { id: workOrderId, workshopId },
    select: { id: true, assignedToId: true, status: true },
  });

  if (!workOrder) {
    throw new WorkOrderTaskServiceError("Work order not found", 404);
  }

  if (
    requireActive &&
    (workOrder.status === WorkOrderStatus.COMPLETED ||
      workOrder.status === WorkOrderStatus.CANCELLED)
  ) {
    throw new WorkOrderTaskServiceError(
      "Tasks cannot be changed after a work order is completed or cancelled",
      409
    );
  }

  if (
    role === "TECHNICIAN" &&
    workOrder.assignedToId !== null &&
    workOrder.assignedToId !== userId
  ) {
    throw new WorkOrderTaskServiceError("Work order not found", 404);
  }

  return workOrder;
}

/**
 * Serialize task mutations with parent work-order status transitions.
 * The parent row lock prevents a task being created or changed after a
 * concurrent request has already checked task completion and closed the order.
 */
async function lockActiveWorkOrder(
  tx: Prisma.TransactionClient,
  workshopId: string,
  workOrderId: string,
  userId: string,
  role: Role
) {
  const rows = await tx.$queryRaw<
    Array<{ id: string; assignedToId: string | null; status: WorkOrderStatus }>
  >`
    SELECT "id", "assignedToId", "status"
    FROM "WorkOrder"
    WHERE "id" = ${workOrderId}::uuid
      AND "workshopId" = ${workshopId}::uuid
    FOR UPDATE
  `;

  const workOrder = rows[0];
  if (!workOrder) {
    throw new WorkOrderTaskServiceError("Work order not found", 404);
  }

  if (
    workOrder.status === WorkOrderStatus.COMPLETED ||
    workOrder.status === WorkOrderStatus.CANCELLED
  ) {
    throw new WorkOrderTaskServiceError(
      "Tasks cannot be changed after a work order is completed or cancelled",
      409
    );
  }

  if (
    role === "TECHNICIAN" &&
    workOrder.assignedToId !== null &&
    workOrder.assignedToId !== userId
  ) {
    throw new WorkOrderTaskServiceError("Work order not found", 404);
  }

  return workOrder;
}

async function validateTaskAssignee(
  workshopId: string,
  assignedToId: string | null | undefined,
  db: MembershipReader = prisma
) {
  if (assignedToId === undefined || assignedToId === null) return;

  const membership = await db.workshopMembership.findFirst({
    where: {
      workshopId,
      userId: assignedToId,
      role: { in: ["OWNER", "MANAGER", "TECHNICIAN"] },
    },
  });

  if (!membership) {
    throw new WorkOrderTaskServiceError(
      "Assigned user must be an eligible member of this workshop",
      400
    );
  }
}

export async function createWorkOrderTask(
  input: CreateWorkOrderTaskInput,
  workshopId: string,
  workOrderId: string
) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkOrder(tx, workshopId, workOrderId, "", "MANAGER");
    await validateTaskAssignee(workshopId, input.assignedToId, tx);

    return tx.workOrderTask.create({
      data: {
        workOrderId,
        title: input.title,
        description: input.description ?? null,
        assignedToId: input.assignedToId ?? null,
        dueDate: input.dueDate ?? null,
      },
      include: taskInclude,
    });
  });
}

export async function getWorkOrderTasks(
  workshopId: string,
  workOrderId: string,
  userId: string,
  role: Role
) {
  await validateParentWorkOrder(workshopId, workOrderId, userId, role);

  return prisma.workOrderTask.findMany({
    where: {
      workOrderId,
      ...(role === "TECHNICIAN"
        ? { OR: [{ assignedToId: userId }, { assignedToId: null }] }
        : {}),
    },
    include: taskInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function getWorkOrderTaskById(
  workshopId: string,
  workOrderId: string,
  taskId: string,
  userId: string,
  role: Role
) {
  await validateParentWorkOrder(workshopId, workOrderId, userId, role);

  const task = await prisma.workOrderTask.findFirst({
    where: {
      id: taskId,
      workOrderId,
      workOrder: { workshopId },
      ...(role === "TECHNICIAN"
        ? { OR: [{ assignedToId: userId }, { assignedToId: null }] }
        : {}),
    },
    include: taskInclude,
  });

  if (!task) throw new WorkOrderTaskServiceError("Task not found", 404);
  return task;
}

export async function updateWorkOrderTask(
  input: UpdateWorkOrderTaskInput,
  workshopId: string,
  workOrderId: string,
  taskId: string
) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkOrder(tx, workshopId, workOrderId, "", "MANAGER");

    const existingTask = await tx.workOrderTask.findFirst({
      where: { id: taskId, workOrderId, workOrder: { workshopId } },
      select: { id: true, status: true },
    });

    if (!existingTask) {
      throw new WorkOrderTaskServiceError("Task not found", 404);
    }
    if (
      existingTask.status === WorkOrderStatus.COMPLETED ||
      existingTask.status === WorkOrderStatus.CANCELLED
    ) {
      throw new WorkOrderTaskServiceError(
        "Completed or cancelled tasks cannot be edited",
        409
      );
    }

    await validateTaskAssignee(workshopId, input.assignedToId, tx);

    const data: Prisma.WorkOrderTaskUncheckedUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.description !== undefined) data.description = input.description;
    if (input.assignedToId !== undefined) data.assignedToId = input.assignedToId;
    if (input.dueDate !== undefined) data.dueDate = input.dueDate;

    return tx.workOrderTask.update({
      where: { id: taskId },
      data,
      include: taskInclude,
    });
  });
}

export async function updateWorkOrderTaskStatus(
  workshopId: string,
  workOrderId: string,
  taskId: string,
  userId: string,
  role: Role,
  status: WorkOrderStatus
) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkOrder(tx, workshopId, workOrderId, userId, role);

    const task = await tx.workOrderTask.findFirst({
      where: { id: taskId, workOrderId, workOrder: { workshopId } },
    });

    if (!task) throw new WorkOrderTaskServiceError("Task not found", 404);
    if (role === "TECHNICIAN" && task.assignedToId !== userId) {
      throw new WorkOrderTaskServiceError(
        "You can only update tasks assigned to you",
        403
      );
    }

    const allowedCurrentStatuses: WorkOrderStatus[] =
      status === "IN_PROGRESS"
        ? ["OPEN"]
        : status === "COMPLETED"
          ? ["IN_PROGRESS"]
          : status === "CANCELLED"
            ? ["OPEN", "IN_PROGRESS"]
            : [];

    if (allowedCurrentStatuses.length === 0) {
      throw new WorkOrderTaskServiceError(
        "A task cannot be reopened through this operation",
        409
      );
    }

    const result = await tx.workOrderTask.updateMany({
      where: {
        id: taskId,
        workOrderId,
        workOrder: { workshopId },
        status: { in: allowedCurrentStatuses },
      },
      data: { status },
    });

    if (result.count === 0) {
      throw new WorkOrderTaskServiceError(
        "Invalid task status transition",
        409
      );
    }

    return tx.workOrderTask.findUnique({
      where: { id: taskId },
      include: taskInclude,
    });
  });
}

export async function deleteWorkOrderTask(
  workshopId: string,
  workOrderId: string,
  taskId: string
) {
  return prisma.$transaction(async (tx) => {
    await lockActiveWorkOrder(tx, workshopId, workOrderId, "", "MANAGER");

    const task = await tx.workOrderTask.findFirst({
      where: { id: taskId, workOrderId, workOrder: { workshopId } },
      select: { id: true, status: true },
    });

    if (!task) throw new WorkOrderTaskServiceError("Task not found", 404);
    if (task.status !== WorkOrderStatus.OPEN) {
      throw new WorkOrderTaskServiceError(
        "Only open tasks can be deleted",
        409
      );
    }

    return tx.workOrderTask.delete({ where: { id: taskId } });
  });
}
