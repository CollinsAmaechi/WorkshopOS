
import { Router } from "express";

import {
  createWorkshop,
  getWorkshops,
  getWorkshopById,
  createWorkshopInvitation,
  acceptWorkshopInvitation,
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

// Workshop invitations
router.post(
  "/workshops/:workshopId/invitations",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission("OWNER"),
  createWorkshopInvitation
);

// Accept an invitation after registering or signing in
router.post(
  "/invitations/accept",
  authenticate,
  acceptWorkshopInvitation
);

// Workshop membership listing
router.get(
  "/workshops/:workshopId/members",
  authenticate,
  workshopExists,
  userBelongsToWorkshop,
  getWorkshopMemberships
);

export default router;
