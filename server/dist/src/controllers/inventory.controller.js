"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createInventoryItem = createInventoryItem;
exports.getInventoryItems = getInventoryItems;
exports.getInventoryItemById = getInventoryItemById;
exports.updateInventoryItem = updateInventoryItem;
exports.deleteInventoryItem = deleteInventoryItem;
exports.createStockMovement = createStockMovement;
exports.getStockMovements = getStockMovements;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const inventory_validation_1 = require("../validations/inventory.validation");
const inventory_service_1 = require("../services/inventory.service");
function handleControllerError(error, res) {
    if (error instanceof zod_1.ZodError) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: error.issues,
        });
    }
    if (error instanceof inventory_service_1.InventoryServiceError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                message: "An inventory item with this SKU already exists",
            });
        }
        if (error.code === "P2003") {
            return res.status(400).json({
                success: false,
                message: "Referenced record does not exist",
            });
        }
    }
    console.error("Inventory controller error:", error);
    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
}
async function createInventoryItem(req, res) {
    try {
        const input = inventory_validation_1.createInventoryItemSchema.parse(req.body);
        const item = await (0, inventory_service_1.createInventoryItem)(input, req.workshop.id, req.userMembership.role);
        return res.status(201).json({
            success: true,
            message: "Inventory item created successfully",
            data: item,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function getInventoryItems(req, res) {
    try {
        const search = typeof req.query.search === "string"
            ? req.query.search
            : undefined;
        const lowStock = req.query.lowStock === "true";
        const items = await (0, inventory_service_1.getInventoryItems)(req.workshop.id, { search, lowStock });
        return res.status(200).json({
            success: true,
            message: "Inventory retrieved successfully",
            data: items,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function getInventoryItemById(req, res) {
    try {
        const item = await (0, inventory_service_1.getInventoryItemById)(req.workshop.id, req.params.itemId);
        if (!item) {
            return res.status(404).json({
                success: false,
                message: "Inventory item not found",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Inventory item retrieved successfully",
            data: item,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function updateInventoryItem(req, res) {
    try {
        const input = inventory_validation_1.updateInventoryItemSchema.parse(req.body);
        const item = await (0, inventory_service_1.updateInventoryItem)(req.workshop.id, req.params.itemId, input, req.userMembership.role);
        return res.status(200).json({
            success: true,
            message: "Inventory item updated successfully",
            data: item,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function deleteInventoryItem(req, res) {
    try {
        await (0, inventory_service_1.deleteInventoryItem)(req.workshop.id, req.params.itemId, req.userMembership.role);
        return res.status(200).json({
            success: true,
            message: "Inventory item deleted successfully",
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function createStockMovement(req, res) {
    try {
        const input = inventory_validation_1.createStockMovementSchema.parse(req.body);
        const result = await (0, inventory_service_1.createStockMovement)(req.workshop.id, req.params.itemId, input, req.user.id, req.userMembership.role);
        return res.status(201).json({
            success: true,
            message: "Stock movement recorded successfully",
            data: result,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
async function getStockMovements(req, res) {
    try {
        const movements = await (0, inventory_service_1.getStockMovements)(req.workshop.id, req.params.itemId);
        return res.status(200).json({
            success: true,
            message: "Stock movements retrieved successfully",
            data: movements,
        });
    }
    catch (error) {
        return handleControllerError(error, res);
    }
}
//# sourceMappingURL=inventory.controller.js.map