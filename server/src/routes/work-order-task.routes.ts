
import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  createWorkOrderTask,
  getWorkOrderTasks,
  getWorkOrderTaskById,
  updateWorkOrderTask,
  updateWorkOrderTaskStatus,
  deleteWorkOrderTask,
} from "../controllers/work-order-task.controller";

const router = Router();

const workshopAccess = [
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
];

router.post(
  "/workshops/:workshopId/work-orders/:workOrderId/tasks",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  createWorkOrderTask
);

router.get(
  "/workshops/:workshopId/work-orders/:workOrderId/tasks",
  ...workshopAccess,
  getWorkOrderTasks
);

router.get(
  "/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId",
  ...workshopAccess,
  getWorkOrderTaskById
);

router.patch(
  "/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateWorkOrderTask
);

router.patch(
  "/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId/status",
  ...workshopAccess,
  hasWorkshopPermission("TECHNICIAN"),
  updateWorkOrderTaskStatus
);

router.delete(
  "/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  deleteWorkOrderTask
);

export default router;
