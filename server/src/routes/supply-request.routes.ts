import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";
import {
  createSupplyRequest,
  getSupplyRequests,
  getSupplyRequestById,
  reviewSupplyRequest,
  issueSupplyRequest,
} from "../controllers/supply-request.controller";

const router = Router();
router.use(authenticate);

const workshopAccess = [workshopExists, userBelongsToWorkshop];

router.post(
  "/workshops/:workshopId/work-orders/:workOrderId/supply-requests",
  ...workshopAccess,
  hasWorkshopPermission("TECHNICIAN"),
  createSupplyRequest
);

router.get(
  "/workshops/:workshopId/supply-requests",
  ...workshopAccess,
  getSupplyRequests
);

router.get(
  "/workshops/:workshopId/supply-requests/:requestId",
  ...workshopAccess,
  getSupplyRequestById
);

router.patch(
  "/workshops/:workshopId/supply-requests/:requestId/review",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  reviewSupplyRequest
);

router.post(
  "/workshops/:workshopId/supply-requests/:requestId/issue",
  ...workshopAccess,
  hasWorkshopPermission("STOREKEEPER"),
  issueSupplyRequest
);

export default router;
