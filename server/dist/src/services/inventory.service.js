"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InventoryServiceError = void 0;
exports.createInventoryItem = createInventoryItem;
exports.getInventoryItems = getInventoryItems;
exports.getInventoryItemById = getInventoryItemById;
exports.updateInventoryItem = updateInventoryItem;
exports.deleteInventoryItem = deleteInventoryItem;
exports.createStockMovement = createStockMovement;
exports.getStockMovements = getStockMovements;
const client_1 = require("@prisma/client");
const database_1 = require("../config/database");
class InventoryServiceError extends Error {
    statusCode;
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.name = "InventoryServiceError";
    }
}
exports.InventoryServiceError = InventoryServiceError;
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
};
function assertInventoryWritePermission(role) {
    const allowedRoles = [
        client_1.Role.OWNER,
        client_1.Role.MANAGER,
        client_1.Role.STOREKEEPER,
    ];
    if (!allowedRoles.includes(role)) {
        throw new InventoryServiceError("You do not have permission to modify inventory", 403);
    }
}
function assertInventoryDeletePermission(role) {
    const allowedRoles = [
        client_1.Role.OWNER,
        client_1.Role.MANAGER,
    ];
    if (!allowedRoles.includes(role)) {
        throw new InventoryServiceError("Only owners and managers can delete inventory items", 403);
    }
}
async function validateSupplier(workshopId, supplierId) {
    if (!supplierId)
        return;
    const supplier = await database_1.prisma.supplier.findFirst({
        where: {
            id: supplierId,
            workshopId,
        },
        select: { id: true },
    });
    if (!supplier) {
        throw new InventoryServiceError("Supplier not found in this workshop", 400);
    }
}
async function findInventoryItem(workshopId, itemId) {
    const item = await database_1.prisma.inventoryItem.findFirst({
        where: {
            id: itemId,
            workshopId,
        },
    });
    if (!item) {
        throw new InventoryServiceError("Inventory item not found", 404);
    }
    return item;
}
async function createInventoryItem(input, workshopId, role) {
    assertInventoryWritePermission(role);
    await validateSupplier(workshopId, input.supplierId);
    return database_1.prisma.inventoryItem.create({
        data: {
            workshopId,
            name: input.name,
            sku: input.sku,
            supplierId: input.supplierId ?? null,
            minStock: input.minStock,
            unitPrice: new client_1.Prisma.Decimal(input.unitPrice),
        },
        include: inventoryInclude,
    });
}
async function getInventoryItems(workshopId, options) {
    const where = {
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
            lte: database_1.prisma.inventoryItem.fields.minStock,
        };
    }
    return database_1.prisma.inventoryItem.findMany({
        where,
        include: inventoryInclude,
        orderBy: {
            name: "asc",
        },
    });
}
async function getInventoryItemById(workshopId, itemId) {
    return database_1.prisma.inventoryItem.findFirst({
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
async function updateInventoryItem(workshopId, itemId, input, role) {
    assertInventoryWritePermission(role);
    const existing = await findInventoryItem(workshopId, itemId);
    if (input.supplierId !== undefined) {
        await validateSupplier(workshopId, input.supplierId);
    }
    return database_1.prisma.inventoryItem.update({
        where: {
            id: existing.id,
        },
        data: {
            ...input,
            unitPrice: input.unitPrice !== undefined
                ? new client_1.Prisma.Decimal(input.unitPrice)
                : undefined,
        },
        include: inventoryInclude,
    });
}
async function deleteInventoryItem(workshopId, itemId, role) {
    assertInventoryDeletePermission(role);
    return database_1.prisma.$transaction(async (tx) => {
        const existing = await tx.inventoryItem.findFirst({
            where: {
                id: itemId,
                workshopId,
            },
            select: {
                id: true,
                quantity: true,
            },
        });
        if (!existing) {
            throw new InventoryServiceError("Inventory item not found", 404);
        }
        if (existing.quantity !== 0) {
            throw new InventoryServiceError("Inventory items must have zero stock before deletion", 409);
        }
        const movementCount = await tx.stockMovement.count({
            where: {
                inventoryItemId: itemId,
                workshopId,
            },
        });
        if (movementCount > 0) {
            throw new InventoryServiceError("Inventory items with stock movement history cannot be deleted", 409);
        }
        return tx.inventoryItem.delete({
            where: {
                id: itemId,
            },
        });
    });
}
async function createStockMovement(workshopId, itemId, input, userId, role) {
    assertInventoryWritePermission(role);
    if (input.type !== client_1.StockMovementType.ADJUST &&
        input.quantity <= 0) {
        throw new InventoryServiceError("IN and OUT quantities must be positive", 400);
    }
    if (input.type === client_1.StockMovementType.ADJUST && input.quantity === 0) {
        throw new InventoryServiceError("Adjustment quantity cannot be zero", 400);
    }
    return database_1.prisma.$transaction(async (tx) => {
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
            throw new InventoryServiceError("Inventory item not found", 404);
        }
        let result;
        if (input.type === client_1.StockMovementType.IN) {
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
        }
        else if (input.type === client_1.StockMovementType.OUT) {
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
        }
        else {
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
            throw new InventoryServiceError("Insufficient stock for this movement", 409);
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
async function getStockMovements(workshopId, itemId) {
    const item = await findInventoryItem(workshopId, itemId);
    return database_1.prisma.stockMovement.findMany({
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
//# sourceMappingURL=inventory.service.js.map