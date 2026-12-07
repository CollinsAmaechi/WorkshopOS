
import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";
import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  createWorkOrder,
  getWorkOrders,
  getWorkOrderById,
  updateWorkOrder,
  updateWorkOrderStatus,
  deleteWorkOrder,
  reassignWorkOrder,
} from "../controllers/work-order.controller";

const router = Router();

const workshopAccess = [
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
];

// Create a work order: OWNER and MANAGER
router.post(
  "/workshops/:workshopId/work-orders",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  createWorkOrder
);

// List work orders: all workshop members
router.get(
  "/workshops/:workshopId/work-orders",
  ...workshopAccess,
  getWorkOrders
);

// View a work order: all workshop members
router.get(
  "/workshops/:workshopId/work-orders/:workOrderId",
  ...workshopAccess,
  getWorkOrderById
);

// Update work order details: OWNER and MANAGER
router.patch(
  "/workshops/:workshopId/work-orders/:workOrderId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateWorkOrder
);

// Update work order status: OWNER, MANAGER and TECHNICIAN
router.patch(
  "/workshops/:workshopId/work-orders/:workOrderId/status",
  ...workshopAccess,
  hasWorkshopPermission("TECHNICIAN"),
  updateWorkOrderStatus
);

// Assign, reassign or unassign a work order: OWNER and MANAGER
router.patch(
  "/workshops/:workshopId/work-orders/:workOrderId/assignee",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  reassignWorkOrder
);

// Delete work order: OWNER and MANAGER
router.delete(
  "/workshops/:workshopId/work-orders/:workOrderId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  deleteWorkOrder
);

export default router;
