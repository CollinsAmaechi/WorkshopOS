import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  Role,
  WorkOrderPriority,
} from "@prisma/client";

import { prisma } from "../config/database";
import {
  createWorkOrder,
  deleteWorkOrder,
  getWorkOrderById,
  getWorkOrders,
  updateWorkOrder,
} from "../services/work-order.service";
import {
  getWorkOrderTaskById,
  updateWorkOrderTask,
  deleteWorkOrderTask,
} from "../services/work-order-task.service";
import {
  createInventoryItem,
  getInventoryItemById,
  getInventoryItems,
} from "../services/inventory.service";
import {
  deleteCustomer,
  getCustomerById,
  getCustomers,
  updateCustomer,
} from "../services/customer.service";
import {
  getSupplierById,
  getSuppliers,
  updateSupplier,
} from "../services/supplier.service";
import {
  getAssetById,
  getAssets,
  updateAsset,
} from "../services/asset.service";
import {
  createMaintenance,
  getMaintenanceById,
  getMaintenanceRecords,
  updateMaintenance,
} from "../services/maintenance.service";
import {
  getAssignmentRequests,
  getMyAssignmentRequests,
} from "../services/work-order-assignment.service";

test(
  "workshop services enforce tenant isolation for reads, writes and related records",
  { skip: process.env.RUN_DB_INTEGRATION !== "1" },
  async () => {
    const suffix = randomUUID();
    const hasStatusCode = (expected: number) => (error: unknown) =>
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      error.statusCode === expected;
    const created = {
      userIds: [] as string[],
      workshopIds: [] as string[],
      customerIds: [] as string[],
      supplierIds: [] as string[],
      workOrderIds: [] as string[],
      taskIds: [] as string[],
      inventoryItemIds: [] as string[],
      assetIds: [] as string[],
      maintenanceIds: [] as string[],
      assignmentRequestIds: [] as string[],
      serviceRequestIds: [] as string[],
      supplyRequestIds: [] as string[],
    };

    const makeUser = async (label: string) => {
      const user = await prisma.user.create({
        data: {
          name: label,
          email: `${label.toLowerCase().replaceAll(" ", "-")}-${suffix}@example.test`,
          passwordHash: "integration-test-only",
        },
      });
      created.userIds.push(user.id);
      return user;
    };

    try {
      await prisma.$connect();

      const ownerA = await makeUser("Owner A");
      const ownerB = await makeUser("Owner B");
      const technicianA = await makeUser("Technician A");

      const workshopA = await prisma.workshop.create({
        data: {
          name: `Workshop A ${suffix}`,
          slug: `workshop-a-${suffix}`,
          ownerId: ownerA.id,
        },
      });
      created.workshopIds.push(workshopA.id);

      const workshopB = await prisma.workshop.create({
        data: {
          name: `Workshop B ${suffix}`,
          slug: `workshop-b-${suffix}`,
          ownerId: ownerB.id,
        },
      });
      created.workshopIds.push(workshopB.id);

      await prisma.workshopMembership.createMany({
        data: [
          { workshopId: workshopA.id, userId: ownerA.id, role: Role.OWNER },
          { workshopId: workshopA.id, userId: technicianA.id, role: Role.TECHNICIAN },
          { workshopId: workshopB.id, userId: ownerB.id, role: Role.OWNER },
        ],
      });

      const [customerA, customerB] = await Promise.all([
        prisma.customer.create({
          data: { workshopId: workshopA.id, name: "Customer A" },
        }),
        prisma.customer.create({
          data: { workshopId: workshopB.id, name: "Customer B" },
        }),
      ]);
      created.customerIds.push(customerA.id, customerB.id);

      const [supplierA, supplierB] = await Promise.all([
        prisma.supplier.create({
          data: { workshopId: workshopA.id, name: "Supplier A" },
        }),
        prisma.supplier.create({
          data: { workshopId: workshopB.id, name: "Supplier B" },
        }),
      ]);
      created.supplierIds.push(supplierA.id, supplierB.id);

      const serviceRequestA = await prisma.serviceRequest.create({
        data: {
          workshopId: workshopA.id,
          customerId: customerA.id,
          requestedById: ownerA.id,
          title: "Workshop A customer request",
        },
      });
      created.serviceRequestIds.push(serviceRequestA.id);

      const [workOrderA, workOrderB] = await Promise.all([
        prisma.workOrder.create({
          data: {
            workshopId: workshopA.id,
            customerId: customerA.id,
            serviceRequestId: serviceRequestA.id,
            title: "Workshop A repair",
          },
        }),
        prisma.workOrder.create({
          data: {
            workshopId: workshopB.id,
            customerId: customerB.id,
            title: "Workshop B repair",
          },
        }),
      ]);
      created.workOrderIds.push(workOrderA.id, workOrderB.id);

      const workOrderWithSupply = await prisma.workOrder.create({
        data: {
          workshopId: workshopA.id,
          title: "Workshop A parts repair",
        },
      });
      created.workOrderIds.push(workOrderWithSupply.id);

      const supplyRequestA = await prisma.supplyRequest.create({
        data: {
          workshopId: workshopA.id,
          workOrderId: workOrderWithSupply.id,
          requestedById: ownerA.id,
          itemName: "Brake pad",
          quantityRequested: 1,
        },
      });
      created.supplyRequestIds.push(supplyRequestA.id);

      const [taskA, taskB] = await Promise.all([
        prisma.workOrderTask.create({
          data: { workOrderId: workOrderA.id, title: "Workshop A task" },
        }),
        prisma.workOrderTask.create({
          data: { workOrderId: workOrderB.id, title: "Workshop B task" },
        }),
      ]);
      created.taskIds.push(taskA.id, taskB.id);

      const [itemA, itemB] = await Promise.all([
        prisma.inventoryItem.create({
          data: {
            workshopId: workshopA.id,
            supplierId: supplierA.id,
            name: "Workshop A part",
            sku: `A-${suffix}`,
          },
        }),
        prisma.inventoryItem.create({
          data: {
            workshopId: workshopB.id,
            supplierId: supplierB.id,
            name: "Workshop B part",
            sku: `B-${suffix}`,
          },
        }),
      ]);
      created.inventoryItemIds.push(itemA.id, itemB.id);

      const [assetA, assetB] = await Promise.all([
        prisma.asset.create({
          data: { workshopId: workshopA.id, name: "Workshop A lift" },
        }),
        prisma.asset.create({
          data: { workshopId: workshopB.id, name: "Workshop B lift" },
        }),
      ]);
      created.assetIds.push(assetA.id, assetB.id);

      const [maintenanceA, maintenanceB] = await Promise.all([
        prisma.maintenanceRecord.create({
          data: { assetId: assetA.id, title: "Workshop A inspection" },
        }),
        prisma.maintenanceRecord.create({
          data: { assetId: assetB.id, title: "Workshop B inspection" },
        }),
      ]);
      created.maintenanceIds.push(maintenanceA.id, maintenanceB.id);

      const requestA = await prisma.workOrderAssignmentRequest.create({
        data: { workOrderId: workOrderA.id, userId: technicianA.id },
      });
      created.assignmentRequestIds.push(requestA.id);

      // Lists must return records belonging only to the requested workshop.
      assert.deepEqual(
        (await getWorkOrders(workshopA.id, ownerA.id, Role.OWNER)).map((row) => row.id).sort(),
        [workOrderA.id, workOrderWithSupply.id].sort()
      );
      assert.deepEqual(
        (await getInventoryItems(workshopA.id)).map((row) => row.id),
        [itemA.id]
      );
      assert.deepEqual(
        (await getCustomers(workshopA.id)).map((row) => row.id),
        [customerA.id]
      );
      assert.deepEqual(
        (await getSuppliers(workshopA.id)).map((row) => row.id),
        [supplierA.id]
      );
      assert.deepEqual(
        (await getAssets(workshopA.id)).map((row) => row.id),
        [assetA.id]
      );
      assert.deepEqual(
        (await getMaintenanceRecords(workshopA.id, ownerA.id, Role.OWNER)).map((row) => row.id),
        [maintenanceA.id]
      );
      assert.deepEqual(
        (await getAssignmentRequests(workshopA.id)).map((row) => row.id),
        [requestA.id]
      );
      assert.deepEqual(
        (await getMyAssignmentRequests(workshopA.id, technicianA.id)).map((row) => row.id),
        [requestA.id]
      );

      // A workshop cannot retrieve another workshop's records by supplying their IDs.
      assert.equal(await getWorkOrderById(workshopB.id, workOrderA.id), null);
      assert.equal(await getInventoryItemById(workshopB.id, itemA.id), null);
      assert.equal(await getCustomerById(workshopB.id, customerA.id), null);
      assert.equal(await getSupplierById(workshopB.id, supplierA.id), null);
      assert.equal(await getAssetById(workshopB.id, assetA.id), null);
      assert.deepEqual(await getAssignmentRequests(workshopB.id), []);
      assert.deepEqual(await getMyAssignmentRequests(workshopB.id, technicianA.id), []);

      await assert.rejects(
        () => getMaintenanceById(workshopB.id, maintenanceA.id, ownerB.id, Role.OWNER),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => getWorkOrderTaskById(workshopB.id, workOrderA.id, taskA.id, ownerB.id, Role.OWNER),
        hasStatusCode(404)
      );

      // Cross-tenant writes must fail before changing the original records.
      await assert.rejects(
        () => updateWorkOrder(workshopB.id, workOrderA.id, { title: "Tampered" }),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => deleteWorkOrder(workshopB.id, workOrderA.id),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => updateWorkOrderTask({ title: "Tampered" }, workshopB.id, workOrderA.id, taskA.id),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => deleteWorkOrderTask(workshopB.id, workOrderA.id, taskA.id),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => updateCustomer(workshopB.id, customerA.id, { name: "Tampered" }, Role.OWNER),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => updateSupplier(workshopB.id, supplierA.id, { name: "Tampered" }, Role.OWNER),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => updateAsset(workshopB.id, assetA.id, { name: "Tampered" }, Role.OWNER),
        hasStatusCode(404)
      );
      await assert.rejects(
        () => updateMaintenance(workshopB.id, maintenanceA.id, { title: "Tampered" }, Role.OWNER),
        hasStatusCode(404)
      );

      // Deletion must preserve customer and work-order history.
      await assert.rejects(
        () => deleteWorkOrder(workshopA.id, workOrderA.id),
        hasStatusCode(409)
      );
      await assert.rejects(
        () => deleteWorkOrder(workshopA.id, workOrderWithSupply.id),
        hasStatusCode(409)
      );
      await assert.rejects(
        () => deleteCustomer(workshopA.id, customerA.id, Role.OWNER),
        hasStatusCode(409)
      );

      // Related records must belong to the same workshop as their parent.
      await assert.rejects(
        () => createWorkOrder({
          title: "Invalid cross-workshop order",
          priority: WorkOrderPriority.MEDIUM,
          customerId: customerB.id,
        }, workshopA.id),
        hasStatusCode(400)
      );
      await assert.rejects(
        () => createInventoryItem({
          name: "Invalid cross-workshop part",
          sku: `INVALID-${suffix}`,
          supplierId: supplierB.id,
          minStock: 0,
          unitPrice: 0,
        }, workshopA.id, Role.OWNER),
        hasStatusCode(400)
      );
      await assert.rejects(
        () => createMaintenance(workshopA.id, {
          assetId: assetB.id,
          title: "Invalid cross-workshop maintenance",
        }, Role.OWNER),
        hasStatusCode(404)
      );

      // Confirm the attempted writes did not mutate the source records.
      assert.equal((await prisma.workOrder.findUniqueOrThrow({ where: { id: workOrderA.id } })).title, "Workshop A repair");
      assert.equal((await prisma.customer.findUniqueOrThrow({ where: { id: customerA.id } })).name, "Customer A");
      assert.equal((await prisma.supplier.findUniqueOrThrow({ where: { id: supplierA.id } })).name, "Supplier A");
      assert.equal((await prisma.asset.findUniqueOrThrow({ where: { id: assetA.id } })).name, "Workshop A lift");
      assert.equal((await prisma.maintenanceRecord.findUniqueOrThrow({ where: { id: maintenanceA.id } })).title, "Workshop A inspection");
      assert.equal((await prisma.workOrderTask.findUniqueOrThrow({ where: { id: taskA.id } })).title, "Workshop A task");
    } finally {
      await prisma.maintenanceRecord.deleteMany({
        where: { id: { in: created.maintenanceIds } },
      });
      await prisma.asset.deleteMany({
        where: { id: { in: created.assetIds } },
      });
      await prisma.workOrderAssignmentRequest.deleteMany({
        where: { id: { in: created.assignmentRequestIds } },
      });
      await prisma.supplyRequest.deleteMany({
        where: { id: { in: created.supplyRequestIds } },
      });
      await prisma.workOrderTask.deleteMany({
        where: { id: { in: created.taskIds } },
      });
      await prisma.workOrder.deleteMany({
        where: { id: { in: created.workOrderIds } },
      });
      await prisma.serviceRequest.deleteMany({
        where: { id: { in: created.serviceRequestIds } },
      });
      await prisma.inventoryItem.deleteMany({
        where: { id: { in: created.inventoryItemIds } },
      });
      await prisma.supplier.deleteMany({
        where: { id: { in: created.supplierIds } },
      });
      await prisma.customer.deleteMany({
        where: { id: { in: created.customerIds } },
      });
      await prisma.workshopMembership.deleteMany({
        where: { workshopId: { in: created.workshopIds } },
      });
      await prisma.workshop.deleteMany({
        where: { id: { in: created.workshopIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: created.userIds } },
      });
      await prisma.$disconnect();
    }
  }
);
