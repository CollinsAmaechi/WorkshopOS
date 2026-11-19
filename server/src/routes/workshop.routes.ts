import { Router } from "express";
import {
  createWorkshop,
  getWorkshops,
  getWorkshopById,
  createWorkshopMembership,
  getWorkshopMemberships,
} from "../controllers/workshop.controller";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

const router = Router();

// Workshop creation
router.post("/workshops", authenticate, createWorkshop);

// Workshop retrieval
router.get("/workshops", authenticate, getWorkshops);

router.get(
  "/workshops/:workshopId",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  getWorkshopById
);

// Workshop membership management
router.post(
  "/workshops/:workshopId/members",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("OWNER"),
  createWorkshopMembership
);

router.get(
  "/workshops/:workshopId/members",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  getWorkshopMemberships
);

export default router;