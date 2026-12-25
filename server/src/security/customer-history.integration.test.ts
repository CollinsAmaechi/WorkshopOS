import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Role } from "@prisma/client";
import { prisma } from "../config/database";
import { deleteCustomer, CustomerServiceError } from "../services/customer.service";

test(
  "customers linked to work-order history cannot be deleted",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
    const suffix = randomUUID();
    let userId: string | undefined;
    let workshopId: string | undefined;
    let customerId: string | undefined;
    let workOrderId: string | undefined;

    try {
      await prisma.$connect();
      const user = await prisma.user.create({
        data: {
          name: "Customer History Owner",
          email: `customer-history-${suffix}@example.test`,
          passwordHash: "test",
        },
      });
      userId = user.id;

      const workshop = await prisma.workshop.create({
        data: {
          name: `Customer History Workshop ${suffix}`,
          slug: `customer-history-${suffix}`,
          ownerId: user.id,
        },
      });
      workshopId = workshop.id;

      const customer = await prisma.customer.create({
        data: {
          workshopId: workshop.id,
          name: "Customer With History",
          email: `history-customer-${suffix}@example.test`,
        },
      });
      customerId = customer.id;

      const workOrder = await prisma.workOrder.create({
        data: {
          workshopId: workshop.id,
          customerId: customer.id,
          title: "Historic engine repair",
        },
      });
      workOrderId = workOrder.id;

      await assert.rejects(
        () => deleteCustomer(workshop.id, customer.id, Role.OWNER),
        (error: unknown) => error instanceof CustomerServiceError && error.statusCode === 409,
      );

      await prisma.workOrder.delete({ where: { id: workOrder.id } });
      workOrderId = undefined;

      await deleteCustomer(workshop.id, customer.id, Role.OWNER);
      customerId = undefined;
    } finally {
      if (workOrderId) await prisma.workOrder.deleteMany({ where: { id: workOrderId } });
      if (customerId) await prisma.customer.deleteMany({ where: { id: customerId } });
      if (workshopId) await prisma.workshop.deleteMany({ where: { id: workshopId } });
      if (userId) await prisma.user.deleteMany({ where: { id: userId } });
      await prisma.$disconnect();
    }
  },
);
