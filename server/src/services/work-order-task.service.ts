
import { Prisma, Role, WorkOrderStatus } from "@prisma/client";
import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";
import { getUserEmail, sendWorkflowEmail } from "./email.service";
import type {
  CreateWorkOrderTaskInput,
  UpdateWorkOrderTaskInput,
} from "../validations/work-order-task.validation";

export class WorkOrderTaskServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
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

async function validateParentWorkOrder(
  workshopId: string,
  workOrderId: string,
  userId: string,
  role: Role
) {
  const workOrder = await prisma.workOrder.findFirst({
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
  assignedToId: string | null | undefined
) {
  if (assignedToId === undefined || assignedToId === null) {
    return;
  }

  const membership = await prisma.workshopMembership.findFirst({
    where: {
      workshopId,
      userId: assignedToId,
      role: {
        in: ["OWNER", "MANAGER", "TECHNICIAN"],
      },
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
  workOrderId: string,
  actorId: string
) {
  await validateParentWorkOrder(
    workshopId,
    workOrderId,
    "",
    "MANAGER"
  );

  await validateTaskAssignee(workshopId, input.assignedToId);

  const task = await prisma.$transaction(async (tx) => {
    const task = await tx.workOrderTask.create({
    data: {
      workOrderId,
      title: input.title,
      description: input.description ?? null,
      assignedToId: input.assignedToId ?? null,
      dueDate: input.dueDate ?? null,
    },
    include: taskInclude,
    });
    await createActivityLog({ workshopId, actorId, action: "CREATED", entityType: "WORK_ORDER_TASK", entityId: task.id, summary: `Created work order task: ${task.title}`, metadata: { workOrderId } }, tx);
    return task;
  });

  if (task.assignedTo?.id) {
    const technicianEmail = await getUserEmail(task.assignedTo.id);
    if (technicianEmail) {
      await sendWorkflowEmail({
        to: technicianEmail,
        subject: `Task assigned: ${task.title}`,
        heading: "A work order task has been assigned to you",
        message: "A task has been assigned to you. Sign in to WorkshopOS to review the instructions.",
        details: [{ label: "Task", value: task.title }],
      });
    }
  }
  return task;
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

export async function updateWorkOrderTask(
  input: UpdateWorkOrderTaskInput,
  workshopId: string,
  workOrderId: string,
  taskId: string,
  actorId: string
) {
  await validateParentWorkOrder(
    workshopId,
    workOrderId,
    "",
    "MANAGER"
  );

  const existingTask = await prisma.workOrderTask.findFirst({
    where: {
      id: taskId,
      workOrderId,
      workOrder: {
        workshopId,
      },
    },
    select: {
      id: true,
      assignedToId: true,
    },
  });

  if (!existingTask) {
    throw new WorkOrderTaskServiceError("Task not found", 404);
  }

  await validateTaskAssignee(workshopId, input.assignedToId);

  const data: Prisma.WorkOrderTaskUncheckedUpdateInput = {};

  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.assignedToId !== undefined) data.assignedToId = input.assignedToId;
  if (input.dueDate !== undefined) data.dueDate = input.dueDate;

  const task = await prisma.$transaction(async (tx) => {
    const task = await tx.workOrderTask.update({ where: { id: taskId }, data, include: taskInclude });
    await createActivityLog({ workshopId, actorId, action: "UPDATED", entityType: "WORK_ORDER_TASK", entityId: task.id, summary: `Updated work order task: ${task.title}`, metadata: { workOrderId } }, tx);
    return task;
  });

  if (input.assignedToId && input.assignedToId !== existingTask.assignedToId) {
    const technicianEmail = await getUserEmail(input.assignedToId);
    if (technicianEmail) {
      await sendWorkflowEmail({
        to: technicianEmail,
        subject: `Task assigned: ${task.title}`,
        heading: "A work order task has been assigned to you",
        message: "A task has been assigned to you. Sign in to WorkshopOS to review the instructions.",
        details: [{ label: "Task", value: task.title }],
      });
    }
  }
  return task;
}

export async function updateWorkOrderTaskStatus(
  workshopId: string,
  workOrderId: string,
  taskId: string,
  userId: string,
  role: Role,
  status: WorkOrderStatus
) {
  await validateParentWorkOrder(workshopId, workOrderId, userId, role);

  const task = await prisma.workOrderTask.findFirst({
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

  return prisma.$transaction(async (tx) => {
  const result = await tx.workOrderTask.updateMany({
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
    throw new WorkOrderTaskServiceError(
      "Invalid task status transition",
      409
    );
  }

  const updated = await tx.workOrderTask.findUnique({ where: { id: taskId }, include: taskInclude });
  await createActivityLog({ workshopId, actorId: userId, action: "STATUS_CHANGED", entityType: "WORK_ORDER_TASK", entityId: taskId, summary: `Changed task status to ${status}`, metadata: { workOrderId, newStatus: status } }, tx);
  return updated;
  });
}

export async function deleteWorkOrderTask(
  workshopId: string,
  workOrderId: string,
  taskId: string,
  actorId: string
) {
  await validateParentWorkOrder(
    workshopId,
    workOrderId,
    "",
    "MANAGER"
  );

  const task = await prisma.workOrderTask.findFirst({
    where: {
      id: taskId,
      workOrderId,
      workOrder: {
        workshopId,
      },
    },
    select: { id: true, title: true },
  });

  if (!task) {
    throw new WorkOrderTaskServiceError("Task not found", 404);
  }

  return prisma.$transaction(async (tx) => {
    const deleted = await tx.workOrderTask.delete({ where: { id: taskId } });
    await createActivityLog({ workshopId, actorId, action: "DELETED", entityType: "WORK_ORDER_TASK", entityId: deleted.id, summary: `Deleted work order task: ${task.title}`, metadata: { workOrderId } }, tx);
    return deleted;
  });
}
