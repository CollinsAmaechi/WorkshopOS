import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { WorkOrderStatus } from "@prisma/client";
import { prisma } from "../config/database";
import { deleteWorkOrder, WorkOrderServiceError } from "../services/work-order.service";

test(
  "work orders with operational history cannot be deleted",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
    const suffix = randomUUID();
    let userId: string | undefined;
    let workshopId: string | undefined;
    let workOrderId: string | undefined;
    let taskId: string | undefined;

    try {
      await prisma.$connect();
      const user = await prisma.user.create({
        data: {
          name: "Work Order History Owner",
          email: `work-order-history-${suffix}@example.test`,
          passwordHash: "test",
        },
      });
      userId = user.id;

      const workshop = await prisma.workshop.create({
        data: {
          name: `History Workshop ${suffix}`,
          slug: `history-workshop-${suffix}`,
          ownerId: user.id,
        },
      });
      workshopId = workshop.id;

      const workOrder = await prisma.workOrder.create({
        data: { workshopId: workshop.id, title: "Brake repair" },
      });
      workOrderId = workOrder.id;

      const task = await prisma.workOrderTask.create({
        data: { workOrderId: workOrder.id, title: "Inspect brake pads" },
      });
      taskId = task.id;

      await assert.rejects(
        () => deleteWorkOrder(workshop.id, workOrder.id),
        (error: unknown) => error instanceof WorkOrderServiceError && error.statusCode === 409,
      );

      await prisma.workOrderTask.delete({ where: { id: task.id } });
      taskId = undefined;
      await prisma.workOrder.update({
        where: { id: workOrder.id },
        data: { status: WorkOrderStatus.COMPLETED },
      });

      await assert.rejects(
        () => deleteWorkOrder(workshop.id, workOrder.id),
        (error: unknown) => error instanceof WorkOrderServiceError && error.statusCode === 409,
      );

      await prisma.workOrder.update({
        where: { id: workOrder.id },
        data: { status: WorkOrderStatus.OPEN },
      });
      await deleteWorkOrder(workshop.id, workOrder.id);
      workOrderId = undefined;
    } finally {
      if (taskId) await prisma.workOrderTask.deleteMany({ where: { id: taskId } });
      if (workOrderId) await prisma.workOrder.deleteMany({ where: { id: workOrderId } });
      if (workshopId) await prisma.workshop.deleteMany({ where: { id: workshopId } });
      if (userId) await prisma.user.deleteMany({ where: { id: userId } });
      await prisma.$disconnect();
    }
  },
);
