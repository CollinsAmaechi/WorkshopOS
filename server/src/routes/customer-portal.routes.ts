import { Router } from "express";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";
import { authenticate } from "../middleware/auth.middleware";
import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";
import {
  cancelCustomerServiceRequest,
  createCustomerServiceRequest,
  discoverWorkshops,
  getCustomerServiceRequests,
  getPublicWorkshopTechnicians,
  getWorkshopServiceRequests,
  reviewWorkshopServiceRequest,
} from "../controllers/customer-portal.controller";

const router = Router();

// Public workshop discovery and technician directory.
router.get("/public/workshops", discoverWorkshops);
router.get("/public/workshops/:workshopId/technicians", getPublicWorkshopTechnicians);

// Customer-owned service requests.
router.post(
  "/customer/workshops/:workshopId/service-requests",
  authenticateCustomer,
  createCustomerServiceRequest
);
router.get(
  "/customer/service-requests",
  authenticateCustomer,
  getCustomerServiceRequests
);
router.post(
  "/customer/service-requests/:requestId/cancel",
  authenticateCustomer,
  cancelCustomerServiceRequest
);

// Staff review queue. Customer tokens cannot pass staff authentication.
router.get(
  "/workshops/:workshopId/service-requests",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  getWorkshopServiceRequests
);
router.patch(
  "/workshops/:workshopId/service-requests/:requestId/review",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  reviewWorkshopServiceRequest
);

export default router;
