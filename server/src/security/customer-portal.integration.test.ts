import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AccountType, Role, ServiceRequestStatus } from "@prisma/client";
import { prisma } from "../config/database";
import {
  cancelCustomerServiceRequest,
  createCustomerServiceRequest,
  getCustomerServiceRequests,
  getWorkshopServiceRequests,
  reviewWorkshopServiceRequest,
} from "../services/customer-portal.service";

test(
  "customer service requests enforce account ownership and workshop scope",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
    const suffix = randomUUID();
    const created = {
      userIds: [] as string[],
      workshopIds: [] as string[],
      customerIds: [] as string[],
      serviceRequestIds: [] as string[],
      workOrderIds: [] as string[],
    };

    try {
      await prisma.$connect();
      const [owner, customer, otherCustomer] = await Promise.all([
        prisma.user.create({
          data: { name: "Portal Owner", email: `portal-owner-${suffix}@example.test`, passwordHash: "test", accountType: AccountType.STAFF },
        }),
        prisma.user.create({
          data: { name: "Portal Customer", email: `portal-customer-${suffix}@example.test`, passwordHash: "test", accountType: AccountType.CUSTOMER },
        }),
        prisma.user.create({
          data: { name: "Other Customer", email: `other-customer-${suffix}@example.test`, passwordHash: "test", accountType: AccountType.CUSTOMER },
        }),
      ]);
      created.userIds.push(owner.id, customer.id, otherCustomer.id);

      const workshop = await prisma.workshop.create({
        data: { name: `Portal Workshop ${suffix}`, slug: `portal-workshop-${suffix}`, ownerId: owner.id },
      });
      created.workshopIds.push(workshop.id);
      await prisma.workshopMembership.create({
        data: { workshopId: workshop.id, userId: owner.id, role: Role.OWNER },
      });

      const pending = await createCustomerServiceRequest(workshop.id, customer.id, {
        title: "Brake inspection",
        description: "Customer reports vibration while braking.",
      });
      created.serviceRequestIds.push(pending.id);

      assert.equal((await getCustomerServiceRequests(customer.id)).length, 1);
      assert.equal((await getCustomerServiceRequests(otherCustomer.id)).length, 0);
      assert.equal((await getWorkshopServiceRequests(workshop.id)).length, 1);

      await assert.rejects(
        () => cancelCustomerServiceRequest(pending.id, otherCustomer.id),
        (error: unknown) => typeof error === "object" && error !== null && "statusCode" in error && error.statusCode === 404,
      );

      const cancelled = await cancelCustomerServiceRequest(pending.id, customer.id);
      assert.equal(cancelled.status, ServiceRequestStatus.CANCELLED);

      const accepted = await createCustomerServiceRequest(workshop.id, customer.id, {
        title: "Engine diagnostic",
      });
      created.serviceRequestIds.push(accepted.id);

      const review = await reviewWorkshopServiceRequest(workshop.id, accepted.id, {
        decision: "ACCEPTED",
      });
      assert.equal(review.status, ServiceRequestStatus.ACCEPTED);
      assert.ok(review.workOrder?.id);
      created.workOrderIds.push(review.workOrder!.id);

      const persisted = await prisma.serviceRequest.findUniqueOrThrow({
        where: { id: accepted.id },
        select: { status: true, workOrder: { select: { serviceRequestId: true, workshopId: true } } },
      });
      assert.equal(persisted.status, ServiceRequestStatus.ACCEPTED);
      assert.equal(persisted.workOrder?.serviceRequestId, accepted.id);
      assert.equal(persisted.workOrder?.workshopId, workshop.id);

      await assert.rejects(
        () => reviewWorkshopServiceRequest(workshop.id, accepted.id, { decision: "REJECTED" }),
        (error: unknown) => typeof error === "object" && error !== null && "statusCode" in error && error.statusCode === 409,
      );
    } finally {
      await prisma.workOrder.deleteMany({ where: { serviceRequestId: { in: created.serviceRequestIds } } });
      await prisma.serviceRequest.deleteMany({ where: { id: { in: created.serviceRequestIds } } });
      await prisma.customer.deleteMany({ where: { userId: { in: created.userIds } } });
      await prisma.workshopMembership.deleteMany({ where: { workshopId: { in: created.workshopIds } } });
      await prisma.workshop.deleteMany({ where: { id: { in: created.workshopIds } } });
      await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
      await prisma.$disconnect();
    }
  },
);
