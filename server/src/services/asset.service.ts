
import { AssetStatus, Role } from "@prisma/client";

import type {
  CreateAssetInput,
  UpdateAssetInput,
} from "../validations/asset.validation";

import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";

export class AssetServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "AssetServiceError";
  }
}

const assetInclude = {
  _count: {
    select: {
      maintenanceRecords: true,
    },
  },
};

function requireManager(role: Role) {
  if (role !== "OWNER" && role !== "MANAGER") {
    throw new AssetServiceError(
      "Insufficient workshop permissions",
      403
    );
  }
}

async function findAsset(workshopId: string, assetId: string) {
  return prisma.asset.findFirst({
    where: {
      id: assetId,
      workshopId,
    },
  });
}

export async function createAsset(
  workshopId: string,
  input: CreateAssetInput,
  role: Role,
  actorId: string
) {
  requireManager(role);

  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.create({
    data: {
      workshopId,
      name: input.name,
      serialNumber: input.serialNumber,
      category: input.category,
      purchaseDate: input.purchaseDate,
      location: input.location,
    },
    include: assetInclude,
    });
    await createActivityLog({ workshopId, actorId, action: "CREATED", entityType: "ASSET", entityId: asset.id, summary: `Created asset: ${asset.name}` }, tx);
    return asset;
  });
}

export async function getAssets(
  workshopId: string,
  filters: {
    search?: string;
    status?: AssetStatus;
    category?: string;
  } = {}
) {
  return prisma.asset.findMany({
    where: {
      workshopId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.category
        ? {
            category: {
              equals: filters.category,
              mode: "insensitive",
            },
          }
        : {}),
      ...(filters.search
        ? {
            OR: [
              {
                name: {
                  contains: filters.search,
                  mode: "insensitive",
                },
              },
              {
                serialNumber: {
                  contains: filters.search,
                  mode: "insensitive",
                },
              },
              {
                category: {
                  contains: filters.search,
                  mode: "insensitive",
                },
              },
              {
                location: {
                  contains: filters.search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    },
    include: assetInclude,
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getAssetById(
  workshopId: string,
  assetId: string
) {
  return prisma.asset.findFirst({
    where: {
      id: assetId,
      workshopId,
    },
    include: assetInclude,
  });
}

export async function updateAsset(
  workshopId: string,
  assetId: string,
  input: UpdateAssetInput,
  role: Role,
  actorId: string
) {
  requireManager(role);

  const asset = await findAsset(workshopId, assetId);

  if (!asset) {
    throw new AssetServiceError("Asset not found", 404);
  }

  if (asset.status === "RETIRED") {
    throw new AssetServiceError(
      "Retired assets cannot be updated",
      409
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.asset.update({ where: { id: asset.id }, data: input, include: assetInclude });
    await createActivityLog({ workshopId, actorId, action: "UPDATED", entityType: "ASSET", entityId: updated.id, summary: `Updated asset: ${updated.name}` }, tx);
    return updated;
  });
}

export async function updateAssetStatus(
  workshopId: string,
  assetId: string,
  status: AssetStatus,
  role: Role,
  actorId: string
) {
  requireManager(role);

  const asset = await findAsset(workshopId, assetId);

  if (!asset) {
    throw new AssetServiceError("Asset not found", 404);
  }

  if (asset.status === status) {
    throw new AssetServiceError(
      `Asset is already ${status}`,
      409
    );
  }

  const allowedTransitions: Record<AssetStatus, AssetStatus[]> = {
    ACTIVE: ["MAINTENANCE", "RETIRED"],
    MAINTENANCE: ["ACTIVE", "RETIRED"],
    RETIRED: [],
  };

  if (!allowedTransitions[asset.status].includes(status)) {
    throw new AssetServiceError(
      `Cannot change asset status from ${asset.status} to ${status}`,
      409
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.asset.update({ where: { id: asset.id }, data: { status }, include: assetInclude });
    await createActivityLog({ workshopId, actorId, action: "STATUS_CHANGED", entityType: "ASSET", entityId: updated.id, summary: `Changed asset ${updated.name} status from ${asset.status} to ${status}`, metadata: { previousStatus: asset.status, newStatus: status } }, tx);
    return updated;
  });
}
