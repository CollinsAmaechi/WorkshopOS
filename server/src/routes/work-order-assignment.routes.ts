
import { Router } from "express";

import {
  requestWorkOrder,
  getMyAssignmentRequests,
  getAssignmentRequests,
  approveAssignmentRequest,
  rejectAssignmentRequest,
} from "../controllers/work-order-assignment.controller";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

const router = Router();

const workshopAccess = [
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
];

// Technician requests an available work order.
router.post(
  "/workshops/:workshopId/work-orders/:workOrderId/requests",
  ...workshopAccess,
  hasWorkshopPermission("TECHNICIAN"),
  requestWorkOrder
);

// Technician views their own assignment requests.
router.get(
  "/workshops/:workshopId/my-assignment-requests",
  ...workshopAccess,
  hasWorkshopPermission("TECHNICIAN"),
  getMyAssignmentRequests
);

// OWNER/MANAGER views all assignment requests.
router.get(
  "/workshops/:workshopId/assignment-requests",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  getAssignmentRequests
);

// OWNER/MANAGER approves an assignment request.
router.patch(
  "/workshops/:workshopId/assignment-requests/:requestId/approve",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  approveAssignmentRequest
);

// OWNER/MANAGER rejects an assignment request.
router.patch(
  "/workshops/:workshopId/assignment-requests/:requestId/reject",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  rejectAssignmentRequest
);

export default router;
