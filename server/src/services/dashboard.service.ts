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

export async function getTechnicianPerformance(workshopId: string) {
  const technicians = await prisma.workshopMembership.findMany({
    where: {
      workshopId,
      role: Role.TECHNICIAN,
    },
    select: {
      userId: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  if (technicians.length === 0) {
    return [];
  }

  const technicianIds = technicians.map((membership) => membership.userId);
  const now = new Date();

  const [workOrders, overdueWorkOrders, tasks, maintenance] =
    await Promise.all([
      prisma.workOrder.groupBy({
        by: ["assignedToId", "status"],
        where: {
          workshopId,
          assignedToId: { in: technicianIds },
        },
        _count: { _all: true },
      }),
      prisma.workOrder.groupBy({
        by: ["assignedToId"],
        where: {
          workshopId,
          assignedToId: { in: technicianIds },
          dueDate: { lt: now },
          status: {
            in: [WorkOrderStatus.OPEN, WorkOrderStatus.IN_PROGRESS],
          },
        },
        _count: { _all: true },
      }),
      prisma.workOrderTask.groupBy({
        by: ["assignedToId", "status"],
        where: {
          assignedToId: { in: technicianIds },
          workOrder: { workshopId },
        },
        _count: { _all: true },
      }),
      prisma.maintenanceRecord.groupBy({
        by: ["assignedToId", "status"],
        where: {
          assignedToId: { in: technicianIds },
          asset: { workshopId },
        },
        _count: { _all: true },
      }),
    ]);

  return technicians
    .map(({ userId, user }) => {
      const technicianWorkOrders = workOrders.filter(
        (item) => item.assignedToId === userId
      );
      const technicianTasks = tasks.filter(
        (item) => item.assignedToId === userId
      );
      const technicianMaintenance = maintenance.filter(
        (item) => item.assignedToId === userId
      );

      const countByStatus = <T extends { status: string; _count: { _all: number } }>(
        rows: T[]
      ) =>
        rows.map((item) => ({
          status: item.status,
          count: item._count._all,
        }));

      const totalWorkOrders = technicianWorkOrders.reduce(
        (sum, item) => sum + item._count._all,
        0
      );
      const completedWorkOrders = technicianWorkOrders.find(
        (item) => item.status === WorkOrderStatus.COMPLETED
      )?._count._all ?? 0;
      const cancelledWorkOrders = technicianWorkOrders.find(
        (item) => item.status === WorkOrderStatus.CANCELLED
      )?._count._all ?? 0;
      const eligibleWorkOrders = totalWorkOrders - cancelledWorkOrders;

      return {
        technician: user,
        workOrders: {
          total: totalWorkOrders,
          overdue: overdueWorkOrders.find(
            (item) => item.assignedToId === userId
          )?._count._all ?? 0,
          completed: completedWorkOrders,
          completionRate: eligibleWorkOrders === 0
            ? 0
            : Number(((completedWorkOrders / eligibleWorkOrders) * 100).toFixed(1)),
          byStatus: countByStatus(technicianWorkOrders),
        },
        tasks: {
          total: technicianTasks.reduce(
            (sum, item) => sum + item._count._all,
            0
          ),
          byStatus: countByStatus(technicianTasks),
        },
        maintenance: {
          total: technicianMaintenance.reduce(
            (sum, item) => sum + item._count._all,
            0
          ),
          byStatus: countByStatus(technicianMaintenance),
        },
      };
    })
    .sort((a, b) => a.technician.name.localeCompare(b.technician.name));
}


export async function getInventoryMovementReport(workshopId: string) {
  const [summary, recentMovements] = await Promise.all([
    prisma.stockMovement.groupBy({
      by: ["type"],
      where: { workshopId },
      _count: { _all: true },
      _sum: { quantity: true },
    }),
    prisma.stockMovement.findMany({
      where: { workshopId },
      select: {
        id: true,
        type: true,
        quantity: true,
        reason: true,
        createdAt: true,
        inventoryItem: {
          select: { id: true, name: true, sku: true },
        },
        createdBy: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const byType = summary.map((item) => ({
    type: item.type,
    movements: item._count._all,
    quantity: item._sum.quantity ?? 0,
  }));

  return {
    totalMovements: byType.reduce((sum, item) => sum + item.movements, 0),
    byType,
    recentMovements,
  };
}

export async function getMaintenanceReport(workshopId: string) {
  const now = new Date();
  const upcomingLimit = new Date(now);
  upcomingLimit.setDate(upcomingLimit.getDate() + 30);

  const [byStatus, overdue, upcoming, recentRecords] = await Promise.all([
    prisma.maintenanceRecord.groupBy({
      by: ["status"],
      where: { asset: { workshopId } },
      _count: { _all: true },
      _sum: { cost: true },
    }),
    prisma.maintenanceRecord.count({
      where: {
        asset: { workshopId },
        scheduledDate: { lt: now },
        status: {
          in: [MaintenanceStatus.SCHEDULED, MaintenanceStatus.IN_PROGRESS],
        },
      },
    }),
    prisma.maintenanceRecord.findMany({
      where: {
        asset: { workshopId },
        scheduledDate: { gte: now, lte: upcomingLimit },
        status: MaintenanceStatus.SCHEDULED,
      },
      select: {
        id: true,
        title: true,
        scheduledDate: true,
        status: true,
        asset: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: { scheduledDate: "asc" },
      take: 20,
    }),
    prisma.maintenanceRecord.findMany({
      where: { asset: { workshopId } },
      select: {
        id: true,
        title: true,
        status: true,
        scheduledDate: true,
        completedDate: true,
        cost: true,
        asset: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        performedBy: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
  ]);

  return {
    totalRecords: byStatus.reduce((sum, item) => sum + item._count._all, 0),
    overdue,
    totalRecordedCost: byStatus.reduce(
      (sum, item) => sum + Number(item._sum.cost ?? 0),
      0
    ),
    byStatus: byStatus.map((item) => ({
      status: item.status,
      count: item._count._all,
      recordedCost: Number(item._sum.cost ?? 0),
    })),
    upcoming,
    recentRecords,
  };
}
