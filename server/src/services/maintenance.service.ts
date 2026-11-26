
import {
  AssetStatus,
  MaintenanceStatus,
  Prisma,
  Role,
} from "@prisma/client";
import type {
  CreateMaintenanceInput,
  UpdateMaintenanceInput,
} from "../validations/maintenance.validation";
import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";

export class MaintenanceServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "MaintenanceServiceError";
  }
}

const maintenanceInclude = {
  asset: {
    select: {
      id: true,
      name: true,
      serialNumber: true,
      category: true,
      status: true,
      location: true,
    },
  },
  assignedTo: {
    select: {
      id: true,
      name: true,
    },
  },
  performedBy: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.MaintenanceRecordInclude;

function requireManager(role: Role) {
  if (role !== Role.OWNER && role !== Role.MANAGER) {
    throw new MaintenanceServiceError(
      "Insufficient workshop permissions",
      403
    );
  }
}

async function validateAsset(
  workshopId: string,
  assetId: string
) {
  const asset = await prisma.asset.findFirst({
    where: {
      id: assetId,
      workshopId,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!asset) {
    throw new MaintenanceServiceError(
      "Asset not found in this workshop",
      404
    );
  }

  if (asset.status === AssetStatus.RETIRED) {
    throw new MaintenanceServiceError(
      "Maintenance cannot be scheduled for a retired asset",
      409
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
      role: Role.TECHNICIAN,
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    throw new MaintenanceServiceError(
      "Assigned user must be a technician in this workshop",
      400
    );
  }
}

async function findMaintenance(
  workshopId: string,
  maintenanceId: string
) {
  const record = await prisma.maintenanceRecord.findFirst({
    where: {
      id: maintenanceId,
      asset: {
        workshopId,
      },
    },
    include: maintenanceInclude,
  });

  if (!record) {
    throw new MaintenanceServiceError(
      "Maintenance record not found",
      404
    );
  }

  return record;
}

export async function createMaintenance(
  workshopId: string,
  input: CreateMaintenanceInput,
  role: Role,
  actorId: string
) {
  requireManager(role);

  await validateAsset(workshopId, input.assetId);
  await validateAssignee(workshopId, input.assignedToId);

  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.create({
    data: {
      assetId: input.assetId,
      title: input.title,
      description: input.description ?? null,
      scheduledDate: input.scheduledDate ?? null,
      cost: input.cost ?? null,
      assignedToId: input.assignedToId ?? null,
    },
    include: maintenanceInclude,
    });
    await createActivityLog({ workshopId, actorId, action: "CREATED", entityType: "MAINTENANCE", entityId: record.id, summary: `Scheduled maintenance: ${record.title}`, metadata: { assetId: input.assetId } }, tx);
    return record;
  });
}

export async function getMaintenanceRecords(
  workshopId: string,
  userId: string,
  role: Role,
  filters: {
    assetId?: string;
    status?: MaintenanceStatus;
  } = {}
) {
  const where: Prisma.MaintenanceRecordWhereInput = {
    asset: {
      workshopId,
    },
    ...(filters.assetId ? { assetId: filters.assetId } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };

  if (role === Role.TECHNICIAN) {
    where.assignedToId = userId;
  }

  return prisma.maintenanceRecord.findMany({
    where,
    include: maintenanceInclude,
    orderBy: [
      { scheduledDate: "asc" },
      { createdAt: "desc" },
    ],
  });
}

export async function getMaintenanceById(
  workshopId: string,
  maintenanceId: string,
  userId: string,
  role: Role
) {
  const record = await findMaintenance(
    workshopId,
    maintenanceId
  );

  if (
    role === Role.TECHNICIAN &&
    record.assignedToId !== userId
  ) {
    throw new MaintenanceServiceError(
      "Maintenance record not found",
      404
    );
  }

  return record;
}

export async function updateMaintenance(
  workshopId: string,
  maintenanceId: string,
  input: UpdateMaintenanceInput,
  role: Role,
  actorId: string
) {
  requireManager(role);

  const existing = await findMaintenance(
    workshopId,
    maintenanceId
  );

  if (
    existing.status === MaintenanceStatus.COMPLETED ||
    existing.status === MaintenanceStatus.CANCELLED
  ) {
    throw new MaintenanceServiceError(
      "Completed or cancelled maintenance records cannot be edited",
      409
    );
  }

  if (input.assignedToId !== undefined) {
    await validateAssignee(
      workshopId,
      input.assignedToId
    );
  }

  return prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.update({ where: { id: maintenanceId }, data: input, include: maintenanceInclude });
    await createActivityLog({ workshopId, actorId, action: "UPDATED", entityType: "MAINTENANCE", entityId: record.id, summary: `Updated maintenance: ${record.title}` }, tx);
    return record;
  });
}

export async function updateMaintenanceStatus(
  workshopId: string,
  maintenanceId: string,
  status: MaintenanceStatus,
  userId: string,
  role: Role
) {
  const existing = await findMaintenance(
    workshopId,
    maintenanceId
  );

  if (role === Role.TECHNICIAN) {
    if (existing.assignedToId !== userId) {
      throw new MaintenanceServiceError(
        "You can only update maintenance assigned to you",
        403
      );
    }

    if (status === MaintenanceStatus.CANCELLED) {
      throw new MaintenanceServiceError(
        "Only owners and managers can cancel maintenance",
        403
      );
    }
  } else if (role !== Role.OWNER && role !== Role.MANAGER) {
    throw new MaintenanceServiceError(
      "Insufficient workshop permissions",
      403
    );
  }

  let allowedCurrentStatuses: MaintenanceStatus[];

  switch (status) {
    case MaintenanceStatus.IN_PROGRESS:
      allowedCurrentStatuses = [
        MaintenanceStatus.SCHEDULED,
      ];
      break;

    case MaintenanceStatus.COMPLETED:
      allowedCurrentStatuses = [
        MaintenanceStatus.IN_PROGRESS,
      ];
      break;

    case MaintenanceStatus.CANCELLED:
      allowedCurrentStatuses = [
        MaintenanceStatus.SCHEDULED,
        MaintenanceStatus.IN_PROGRESS,
      ];
      break;

    case MaintenanceStatus.SCHEDULED:
      throw new MaintenanceServiceError(
        "Maintenance cannot be reopened through this operation",
        409
      );
  }

  return prisma.$transaction(async (tx) => {
  const result = await tx.maintenanceRecord.updateMany({
    where: {
      id: maintenanceId,
      asset: {
        workshopId,
      },
      status: {
        in: allowedCurrentStatuses,
      },
      ...(role === Role.TECHNICIAN
        ? { assignedToId: userId }
        : {}),
    },
    data: {
      status,
      ...(status === MaintenanceStatus.COMPLETED
        ? {
            completedDate: new Date(),
            performedById: userId,
          }
        : {}),
    },
  });

  if (result.count === 0) {
    throw new MaintenanceServiceError(
      "This maintenance status transition is not allowed",
      409
    );
  }

  const record = await tx.maintenanceRecord.findFirst({ where: { id: maintenanceId, asset: { workshopId } }, include: maintenanceInclude });
  await createActivityLog({ workshopId, actorId: userId, action: "STATUS_CHANGED", entityType: "MAINTENANCE", entityId: maintenanceId, summary: `Changed maintenance status to ${status}`, metadata: { newStatus: status } }, tx);
  return record;
  });
}
