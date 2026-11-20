import { Router } from "express";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";
import { authenticateStaff } from "../middleware/auth.middleware";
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
  getCustomerProfile,
  getCustomerWorkshopProfile,
  saveCustomerWorkshopProfile,
  getPublicWorkshopTechnicians,
  getWorkshopServiceRequests,
  getWorkshopServiceRequestById,
  reviewWorkshopServiceRequest,
} from "../controllers/customer-portal.controller";

const publicRouter = Router();
const customerRouter = Router();
const staffServiceRequestRouter = Router();

// Public API: mounted under /api/public.
publicRouter.get("/workshops", discoverWorkshops);
publicRouter.get("/workshops/:workshopId/technicians", getPublicWorkshopTechnicians);

// Customer API: mounted under /api/customer.
customerRouter.get("/profile", authenticateCustomer, getCustomerProfile);
customerRouter.get(
  "/workshops/:workshopId/profile",
  authenticateCustomer,
  getCustomerWorkshopProfile
);
customerRouter.put(
  "/workshops/:workshopId/profile",
  authenticateCustomer,
  saveCustomerWorkshopProfile
);
customerRouter.post(
  "/workshops/:workshopId/service-requests",
  authenticateCustomer,
  createCustomerServiceRequest
);
customerRouter.get(
  "/service-requests",
  authenticateCustomer,
  getCustomerServiceRequests
);
customerRouter.post(
  "/service-requests/:requestId/cancel",
  authenticateCustomer,
  cancelCustomerServiceRequest
);

// Staff-only review API: mounted under /api/staff.
staffServiceRequestRouter.use(authenticateStaff);
staffServiceRequestRouter.get(
  "/workshops/:workshopId/service-requests",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  getWorkshopServiceRequests
);
staffServiceRequestRouter.get(
  "/workshops/:workshopId/service-requests/:requestId",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  getWorkshopServiceRequestById
);
staffServiceRequestRouter.patch(
  "/workshops/:workshopId/service-requests/:requestId/review",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("MANAGER"),
  reviewWorkshopServiceRequest
);

export const publicPortalRoutes = publicRouter;
export const customerPortalRoutes = customerRouter;
export const staffServiceRequestRoutes = staffServiceRequestRouter;
