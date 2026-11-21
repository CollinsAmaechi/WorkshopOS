
import {
  Prisma,
  Role,
  StockMovementType,
} from "@prisma/client";

import type {
  CreateInventoryItemInput,
  UpdateInventoryItemInput,
  CreateStockMovementInput,
} from "../validations/inventory.validation";

import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";

export class InventoryServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "InventoryServiceError";
  }
}

const inventoryInclude = {
  supplier: {
    select: {
      id: true,
      name: true,
      contactPerson: true,
      phone: true,
      email: true,
    },
  },
  _count: {
    select: {
      stockMovements: true,
    },
  },
} satisfies Prisma.InventoryItemInclude;



function assertInventoryWritePermission(role: Role) {
  const allowedRoles: Role[] = [
    Role.OWNER,
    Role.MANAGER,
    Role.STOREKEEPER,
  ];

  if (!allowedRoles.includes(role)) {
    throw new InventoryServiceError(
      "You do not have permission to modify inventory",
      403
    );
  }
}

function assertInventoryDeletePermission(role: Role) {
  const allowedRoles: Role[] = [
    Role.OWNER,
    Role.MANAGER,
  ];

  if (!allowedRoles.includes(role)) {
    throw new InventoryServiceError(
      "Only owners and managers can delete inventory items",
      403
    );
  }
}


async function validateSupplier(
  workshopId: string,
  supplierId?: string | null
) {
  if (!supplierId) return;

  const supplier = await prisma.supplier.findFirst({
    where: {
      id: supplierId,
      workshopId,
    },
    select: { id: true },
  });

  if (!supplier) {
    throw new InventoryServiceError(
      "Supplier not found in this workshop",
      400
    );
  }
}

async function findInventoryItem(
  workshopId: string,
  itemId: string
) {
  const item = await prisma.inventoryItem.findFirst({
    where: {
      id: itemId,
      workshopId,
    },
  });

  if (!item) {
    throw new InventoryServiceError(
      "Inventory item not found",
      404
    );
  }

  return item;
}

export async function createInventoryItem(
  input: CreateInventoryItemInput,
  workshopId: string,
  role: Role,
  actorId: string
) {
  assertInventoryWritePermission(role);
  await validateSupplier(workshopId, input.supplierId);

  return prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.create({
      data: {
        workshopId,
        name: input.name,
        sku: input.sku,
        supplierId: input.supplierId ?? null,
        minStock: input.minStock,
        unitPrice: new Prisma.Decimal(input.unitPrice),
      },
      include: inventoryInclude,
    });

    await createActivityLog({
      workshopId,
      actorId,
      action: "CREATED",
      entityType: "INVENTORY_ITEM",
      entityId: item.id,
      summary: `Created inventory item: ${item.name}`,
    }, tx);

    return item;
  });
}

export async function getInventoryItems(
  workshopId: string,
  options?: {
    search?: string;
    lowStock?: boolean;
  }
) {
  const where: Prisma.InventoryItemWhereInput = {
    workshopId,
  };

  if (options?.search?.trim()) {
    where.OR = [
      {
        name: {
          contains: options.search.trim(),
          mode: "insensitive",
        },
      },
      {
        sku: {
          contains: options.search.trim(),
          mode: "insensitive",
        },
      },
    ];
  }

  if (options?.lowStock) {
    where.quantity = {
      lte: prisma.inventoryItem.fields.minStock,
    };
  }

  return prisma.inventoryItem.findMany({
    where,
    include: inventoryInclude,
    orderBy: {
      name: "asc",
    },
  });
}

export async function getInventoryItemById(
  workshopId: string,
  itemId: string
) {
  return prisma.inventoryItem.findFirst({
    where: {
      id: itemId,
      workshopId,
    },
    include: {
      ...inventoryInclude,
      stockMovements: {
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 20,
      },
    },
  });
}

export async function updateInventoryItem(
  workshopId: string,
  itemId: string,
  input: UpdateInventoryItemInput,
  role: Role,
  actorId: string
) {
  assertInventoryWritePermission(role);

  if (input.supplierId !== undefined) {
    await validateSupplier(workshopId, input.supplierId);
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.inventoryItem.findFirst({
      where: { id: itemId, workshopId },
      select: { id: true },
    });

    if (!existing) {
      throw new InventoryServiceError("Inventory item not found", 404);
    }

    const item = await tx.inventoryItem.update({
      where: { id: existing.id },
      data: {
        ...input,
        unitPrice:
          input.unitPrice !== undefined
            ? new Prisma.Decimal(input.unitPrice)
            : undefined,
      },
      include: inventoryInclude,
    });

    await createActivityLog({
      workshopId,
      actorId,
      action: "UPDATED",
      entityType: "INVENTORY_ITEM",
      entityId: item.id,
      summary: `Updated inventory item: ${item.name}`,
    }, tx);

    return item;
  });
}

export async function deleteInventoryItem(
  workshopId: string,
  itemId: string,
  role: Role,
  actorId: string
) {
  assertInventoryDeletePermission(role);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.inventoryItem.findFirst({
      where: { id: itemId, workshopId },
      select: {
        id: true,
        name: true,
        quantity: true,
      },
    });

    if (!existing) {
      throw new InventoryServiceError("Inventory item not found", 404);
    }

    if (existing.quantity !== 0) {
      throw new InventoryServiceError(
        "Inventory items must have zero stock before deletion",
        409
      );
    }

    const movementCount = await tx.stockMovement.count({
      where: {
        inventoryItemId: itemId,
        workshopId,
      },
    });

    if (movementCount > 0) {
      throw new InventoryServiceError(
        "Inventory items with stock movement history cannot be deleted",
        409
      );
    }

    const deletedItem = await tx.inventoryItem.delete({
      where: { id: itemId },
    });

    await createActivityLog({
      workshopId,
      actorId,
      action: "DELETED",
      entityType: "INVENTORY_ITEM",
      entityId: deletedItem.id,
      summary: `Deleted inventory item: ${existing.name}`,
    }, tx);

    return deletedItem;
  });
}

export async function createStockMovement(
  workshopId: string,
  itemId: string,
  input: CreateStockMovementInput,
  userId: string,
  role: Role
) {
  assertInventoryWritePermission(role);

  if (
    input.type !== StockMovementType.ADJUST &&
    input.quantity <= 0
  ) {
    throw new InventoryServiceError(
      "IN and OUT quantities must be positive",
      400
    );
  }

  if (input.type === StockMovementType.ADJUST && input.quantity === 0) {
    throw new InventoryServiceError(
      "Adjustment quantity cannot be zero",
      400
    );
  }

  return prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.findFirst({
      where: {
        id: itemId,
        workshopId,
      },
      select: {
        id: true,
        quantity: true,
      },
    });

    if (!item) {
      throw new InventoryServiceError(
        "Inventory item not found",
        404
      );
    }

    let result;

    if (input.type === StockMovementType.IN) {
      result = await tx.inventoryItem.updateMany({
        where: {
          id: itemId,
          workshopId,
        },
        data: {
          quantity: {
            increment: input.quantity,
          },
        },
      });
    } else if (input.type === StockMovementType.OUT) {
      result = await tx.inventoryItem.updateMany({
        where: {
          id: itemId,
          workshopId,
          quantity: {
            gte: input.quantity,
          },
        },
        data: {
          quantity: {
            decrement: input.quantity,
          },
        },
      });
    } else {
      const adjustment = input.quantity;

      result = await tx.inventoryItem.updateMany({
        where: {
          id: itemId,
          workshopId,
          ...(adjustment < 0
            ? { quantity: { gte: Math.abs(adjustment) } }
            : {}),
        },
        data: {
          quantity: {
            increment: adjustment,
          },
        },
      });
    }

    if (result.count === 0) {
      throw new InventoryServiceError(
        "Insufficient stock for this movement",
        409
      );
    }

    const movement = await tx.stockMovement.create({
      data: {
        workshopId,
        inventoryItemId: itemId,
        type: input.type,
        quantity: input.quantity,
        reason: input.reason ?? null,
        createdById: userId,
      },
    });

    await createActivityLog({
      workshopId,
      actorId: userId,
      action: "STOCK_MOVEMENT",
      entityType: "STOCK_MOVEMENT",
      entityId: movement.id,
      summary: `${input.type} stock movement for inventory item ${itemId}: ${input.quantity}`,
      metadata: {
        inventoryItemId: itemId,
        movementType: input.type,
        quantity: input.quantity,
        reason: input.reason ?? null,
      },
    }, tx);

    return {
      movement,
      inventory: await tx.inventoryItem.findFirst({
        where: {
          id: itemId,
          workshopId,
        },
        include: inventoryInclude,
      }),
    };
  });
}

export async function getStockMovements(
  workshopId: string,
  itemId: string
) {
  const item = await findInventoryItem(workshopId, itemId);

  return prisma.stockMovement.findMany({
    where: {
      workshopId,
      inventoryItemId: item.id,
    },
    include: {
      createdBy: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}
