import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  getDashboardController,
  getTechnicianPerformanceController,
  getInventoryMovementReportController,
  getMaintenanceReportController,
} from "../controllers/dashboard.controller";

const router = Router();

router.use(authenticate);

router.get(
  "/workshops/:workshopId/dashboard",
  workshopExists,
  userBelongsToWorkshop,
  getDashboardController
);

router.get(
  "/workshops/:workshopId/reports/technician-performance",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  getTechnicianPerformanceController
);

export default router;

router.get(
  "/workshops/:workshopId/reports/inventory-movements",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  getInventoryMovementReportController
);

router.get(
  "/workshops/:workshopId/reports/maintenance",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  getMaintenanceReportController
);
