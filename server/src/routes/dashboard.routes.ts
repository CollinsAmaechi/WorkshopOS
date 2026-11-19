import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
} from "../middleware/workshop.middleware";

import {
  getDashboardController,
} from "../controllers/dashboard.controller";

const router = Router();

router.use(authenticate);

router.get(
  "/workshops/:workshopId/dashboard",
  workshopExists,
  userBelongsToWorkshop,
  getDashboardController
);

export default router;