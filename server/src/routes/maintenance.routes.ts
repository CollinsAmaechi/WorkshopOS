
import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  createMaintenance,
  getMaintenanceRecords,
  getMaintenanceById,
  updateMaintenance,
  updateMaintenanceStatus,
} from "../controllers/maintenance.controller";

const router = Router();

router.use(authenticate);

const workshopAccess = [
  workshopExists,
  userBelongsToWorkshop,
];

router.post(
  "/workshops/:workshopId/maintenance",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  createMaintenance
);

router.get(
  "/workshops/:workshopId/maintenance",
  ...workshopAccess,
  getMaintenanceRecords
);

router.get(
  "/workshops/:workshopId/maintenance/:maintenanceId",
  ...workshopAccess,
  getMaintenanceById
);

router.patch(
  "/workshops/:workshopId/maintenance/:maintenanceId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateMaintenance
);

router.patch(
  "/workshops/:workshopId/maintenance/:maintenanceId/status",
  ...workshopAccess,
  updateMaintenanceStatus
);

export default router;
