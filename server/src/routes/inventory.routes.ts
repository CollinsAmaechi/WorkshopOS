
import { Router } from "express";

import {
  createInventoryItem,
  getInventoryItems,
  getInventoryItemById,
  updateInventoryItem,
  deleteInventoryItem,
  createStockMovement,
  getStockMovements,
} from "../controllers/inventory.controller";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

const router = Router();

router.use(authenticate);

// Inventory items
router.post(
  "/workshops/:workshopId/inventory",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("STOREKEEPER"),
  createInventoryItem
);

router.get(
  "/workshops/:workshopId/inventory",
  workshopExists,
  userBelongsToWorkshop,
  getInventoryItems
);

router.get(
  "/workshops/:workshopId/inventory/:itemId",
  workshopExists,
  userBelongsToWorkshop,
  getInventoryItemById
);

router.patch(
  "/workshops/:workshopId/inventory/:itemId",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("STOREKEEPER"),
  updateInventoryItem
);

router.delete(
  "/workshops/:workshopId/inventory/:itemId",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  deleteInventoryItem
);

// Stock movements
router.post(
  "/workshops/:workshopId/inventory/:itemId/movements",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("STOREKEEPER"),
  createStockMovement
);

router.get(
  "/workshops/:workshopId/inventory/:itemId/movements",
  workshopExists,
  userBelongsToWorkshop,
  getStockMovements
);

export default router;
