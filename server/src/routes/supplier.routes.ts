
import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";
import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  createSupplier,
  getSuppliers,
  getSupplierById,
  updateSupplier,
  deleteSupplier,
} from "../controllers/supplier.controller";

const router = Router();

router.use(authenticate);

const workshopAccess = [
  workshopExists,
  userBelongsToWorkshop,
];

router.post(
  "/workshops/:workshopId/suppliers",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  createSupplier
);

router.get(
  "/workshops/:workshopId/suppliers",
  ...workshopAccess,
  getSuppliers
);

router.get(
  "/workshops/:workshopId/suppliers/:supplierId",
  ...workshopAccess,
  getSupplierById
);

router.patch(
  "/workshops/:workshopId/suppliers/:supplierId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateSupplier
);

router.delete(
  "/workshops/:workshopId/suppliers/:supplierId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  deleteSupplier
);

export default router;
