import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  workshopExists,
  userBelongsToWorkshop,
} from "../middleware/workshop.middleware";
import { getWorkshopActivityController } from "../controllers/activity.controller";

const router = Router();

router.use(authenticate);

router.get(
  "/workshops/:workshopId/activity",
  workshopExists,
  userBelongsToWorkshop,
  getWorkshopActivityController
);

export default router;
