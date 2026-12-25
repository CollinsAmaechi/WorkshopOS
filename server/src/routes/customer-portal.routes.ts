import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate } from "../middleware/auth.middleware";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";
import { workshopExists, userBelongsToWorkshop, hasWorkshopPermission } from "../middleware/workshop.middleware";
import {
  cancelServiceRequest,
  listCustomerServiceRequests,
  listPublicWorkshops,
  listWorkshopServiceRequests,
  reviewServiceRequest,
  submitServiceRequest,
} from "../controllers/customer-portal.controller";

export const publicPortalRoutes = Router();
export const customerPortalRoutes = Router();
export const staffServiceRequestRoutes = Router();

publicPortalRoutes.get("/workshops", listPublicWorkshops);

customerPortalRoutes.use(authenticateCustomer);
customerPortalRoutes.post("/workshops/:workshopId/service-requests", submitServiceRequest);
customerPortalRoutes.get("/service-requests", listCustomerServiceRequests);
customerPortalRoutes.post("/service-requests/:requestId/cancel", cancelServiceRequest);

staffServiceRequestRoutes.use(authenticate);
staffServiceRequestRoutes.get(
  "/workshops/:workshopId/service-requests",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission(Role.MANAGER),
  listWorkshopServiceRequests,
);
staffServiceRequestRoutes.patch(
  "/workshops/:workshopId/service-requests/:requestId/review",
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission(Role.MANAGER),
  reviewServiceRequest,
);
