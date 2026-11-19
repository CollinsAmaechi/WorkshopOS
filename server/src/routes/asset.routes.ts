
import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";

import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  createAsset,
  getAssets,
  getAssetById,
  updateAsset,
  updateAssetStatus,
} from "../controllers/asset.controller";

const router = Router();

router.use(authenticate);

const workshopAccess = [
  workshopExists,
  userBelongsToWorkshop,
];

router.post(
  "/workshops/:workshopId/assets",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  createAsset
);

router.get(
  "/workshops/:workshopId/assets",
  ...workshopAccess,
  getAssets
);

router.get(
  "/workshops/:workshopId/assets/:assetId",
  ...workshopAccess,
  getAssetById
);

router.patch(
  "/workshops/:workshopId/assets/:assetId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateAsset
);

router.patch(
  "/workshops/:workshopId/assets/:assetId/status",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateAssetStatus
);

export default router;
