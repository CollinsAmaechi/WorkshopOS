import {
  MaintenanceStatus,
  Role,
  WorkOrderStatus,
} from "@prisma/client";

import { prisma } from "../config/database";

export async function getDashboard(
  workshopId: string,
  userId: string,
  role: Role
) {
  const now = new Date();

  if (role === Role.TECHNICIAN) {
    const [workOrders, tasks, maintenance] = await Promise.all([
      prisma.workOrder.groupBy({
        by: ["status"],
        where: { workshopId, assignedToId: userId },
        _count: { _all: true },
      }),

      prisma.workOrderTask.groupBy({
        by: ["status"],
        where: {
          workOrder: { workshopId },
          assignedToId: userId,
        },
        _count: { _all: true },
      }),

      prisma.maintenanceRecord.groupBy({
        by: ["status"],
        where: {
          asset: { workshopId },
          assignedToId: userId,
        },
        _count: { _all: true },
      }),
    ]);

    return {
      role,
      workOrders: workOrders.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      tasks: tasks.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      maintenance: maintenance.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
    };
  }

  const inventoryItems = await prisma.inventoryItem.findMany({
    where: { workshopId },
    select: {
      quantity: true,
      minStock: true,
      unitPrice: true,
    },
  });

  const inventory = {
    totalItems: inventoryItems.length,
    totalQuantity: inventoryItems.reduce(
      (sum, item) => sum + item.quantity,
      0
    ),
    lowStock: inventoryItems.filter(
      (item) => item.quantity > 0 && item.quantity <= item.minStock
    ).length,
    outOfStock: inventoryItems.filter(
      (item) => item.quantity === 0
    ).length,
    totalValue: inventoryItems.reduce(
      (sum, item) =>
        sum + item.quantity * Number(item.unitPrice),
      0
    ),
  };

  if (role === Role.STOREKEEPER) {
    return {
      role,
      inventory,
    };
  }

  const [
    workOrders,
    overdueWorkOrders,
    tasks,
    assets,
    maintenance,
    overdueMaintenance,
    customers,
    suppliers,
    technicians,
  ] = await Promise.all([
    prisma.workOrder.groupBy({
      by: ["status"],
      where: { workshopId },
      _count: { _all: true },
    }),

    prisma.workOrder.count({
      where: {
        workshopId,
        dueDate: { lt: now },
        status: {
          in: [
            WorkOrderStatus.OPEN,
            WorkOrderStatus.IN_PROGRESS,
          ],
        },
      },
    }),

    prisma.workOrderTask.groupBy({
      by: ["status"],
      where: {
        workOrder: { workshopId },
      },
      _count: { _all: true },
    }),

    prisma.asset.groupBy({
      by: ["status"],
      where: { workshopId },
      _count: { _all: true },
    }),

    prisma.maintenanceRecord.groupBy({
      by: ["status"],
      where: {
        asset: { workshopId },
      },
      _count: { _all: true },
    }),

    prisma.maintenanceRecord.count({
      where: {
        asset: { workshopId },
        scheduledDate: { lt: now },
        status: {
          in: [
            MaintenanceStatus.SCHEDULED,
            MaintenanceStatus.IN_PROGRESS,
          ],
        },
      },
    }),

    prisma.customer.count({
      where: { workshopId },
    }),

    prisma.supplier.count({
      where: { workshopId },
    }),

    prisma.workshopMembership.count({
      where: {
        workshopId,
        role: Role.TECHNICIAN,
      },
    }),
  ]);

  return {
    role,
    workOrders: {
      total: workOrders.reduce(
        (sum, item) => sum + item._count._all,
        0
      ),
      overdue: overdueWorkOrders,
      byStatus: workOrders.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
    },
    tasks: {
      total: tasks.reduce(
        (sum, item) => sum + item._count._all,
        0
      ),
      byStatus: tasks.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
    },
    inventory,
    assets: assets.map((item) => ({
      status: item.status,
      count: item._count._all,
    })),
    maintenance: {
      byStatus: maintenance.map((item) => ({
        status: item.status,
        count: item._count._all,
      })),
      overdue: overdueMaintenance,
    },
    customers,
    suppliers,
    technicians,
  };
}