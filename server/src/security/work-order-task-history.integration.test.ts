import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Role, WorkOrderStatus } from "@prisma/client";
import { prisma } from "../config/database";
import {
  createWorkOrderTask,
  deleteWorkOrderTask,
  getWorkOrderTasks,
  updateWorkOrderTaskStatus,
  WorkOrderTaskServiceError,
} from "../services/work-order-task.service";
import { updateWorkOrderStatus, WorkOrderServiceError } from "../services/work-order.service";

test(
  "task history is retained and task mutations stop when the parent work order closes",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
    const suffix = randomUUID();
    let userId: string | undefined;
    let workshopId: string | undefined;
    let workOrderId: string | undefined;

    try {
      await prisma.$connect();
      const user = await prisma.user.create({
        data: {
          name: "Task Lifecycle Owner",
          email: `task-lifecycle-${suffix}@example.test`,
          passwordHash: "test",
        },
      });
      userId = user.id;

      const workshop = await prisma.workshop.create({
        data: {
          name: `Task Workshop ${suffix}`,
          slug: `task-workshop-${suffix}`,
          ownerId: user.id,
        },
      });
      workshopId = workshop.id;

      const workOrder = await prisma.workOrder.create({
        data: { workshopId: workshop.id, title: "Suspension repair" },
      });
      workOrderId = workOrder.id;

      const completedTask = await createWorkOrderTask(
        { title: "Inspect suspension" },
        workshop.id,
        workOrder.id,
      );

      await updateWorkOrderStatus(workshop.id, workOrder.id, WorkOrderStatus.IN_PROGRESS);
      await assert.rejects(
        () => updateWorkOrderStatus(workshop.id, workOrder.id, WorkOrderStatus.COMPLETED),
        (error: unknown) => error instanceof WorkOrderServiceError && error.statusCode === 409,
      );

      await updateWorkOrderTaskStatus(
        workshop.id,
        workOrder.id,
        completedTask.id,
        user.id,
        Role.MANAGER,
        WorkOrderStatus.IN_PROGRESS,
      );
      await updateWorkOrderTaskStatus(
        workshop.id,
        workOrder.id,
        completedTask.id,
        user.id,
        Role.MANAGER,
        WorkOrderStatus.COMPLETED,
      );

      await assert.rejects(
        () => deleteWorkOrderTask(workshop.id, workOrder.id, completedTask.id),
        (error: unknown) => error instanceof WorkOrderTaskServiceError && error.statusCode === 409,
      );

      const openTask = await createWorkOrderTask(
        { title: "Prepare replacement parts" },
        workshop.id,
        workOrder.id,
      );
      await deleteWorkOrderTask(workshop.id, workOrder.id, openTask.id);

      await updateWorkOrderStatus(workshop.id, workOrder.id, WorkOrderStatus.COMPLETED);

      await assert.rejects(
        () => createWorkOrderTask(
          { title: "Late task after completion" },
          workshop.id,
          workOrder.id,
        ),
        (error: unknown) => error instanceof WorkOrderTaskServiceError && error.statusCode === 409,
      );

      const history = await getWorkOrderTasks(
        workshop.id,
        workOrder.id,
        user.id,
        Role.MANAGER,
      );
      assert.equal(history.length, 1);
      assert.equal(history[0].status, WorkOrderStatus.COMPLETED);
    } finally {
      if (workOrderId) {
        await prisma.workOrderTask.deleteMany({ where: { workOrderId } });
        await prisma.workOrder.deleteMany({ where: { id: workOrderId } });
      }
      if (workshopId) await prisma.workshop.deleteMany({ where: { id: workshopId } });
      if (userId) await prisma.user.deleteMany({ where: { id: userId } });
      await prisma.$disconnect();
    }
  },
);
