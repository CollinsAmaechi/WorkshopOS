"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const inventory_controller_1 = require("../controllers/inventory.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const workshop_middleware_1 = require("../middleware/workshop.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
// Inventory items
router.post("/workshops/:workshopId/inventory", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, (0, workshop_middleware_1.hasWorkshopPermission)("STOREKEEPER"), inventory_controller_1.createInventoryItem);
router.get("/workshops/:workshopId/inventory", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, inventory_controller_1.getInventoryItems);
router.get("/workshops/:workshopId/inventory/:itemId", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, inventory_controller_1.getInventoryItemById);
router.patch("/workshops/:workshopId/inventory/:itemId", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, (0, workshop_middleware_1.hasWorkshopPermission)("STOREKEEPER"), inventory_controller_1.updateInventoryItem);
router.delete("/workshops/:workshopId/inventory/:itemId", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), inventory_controller_1.deleteInventoryItem);
// Stock movements
router.post("/workshops/:workshopId/inventory/:itemId/movements", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, (0, workshop_middleware_1.hasWorkshopPermission)("STOREKEEPER"), inventory_controller_1.createStockMovement);
router.get("/workshops/:workshopId/inventory/:itemId/movements", workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, inventory_controller_1.getStockMovements);
exports.default = router;
//# sourceMappingURL=inventory.routes.js.map