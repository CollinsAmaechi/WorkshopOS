
import { Router } from "express";

import { authenticate } from "../middleware/auth.middleware";
import {
  workshopExists,
  userBelongsToWorkshop,
  hasWorkshopPermission,
} from "../middleware/workshop.middleware";

import {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
} from "../controllers/customer.controller";

const router = Router();

router.use(authenticate);

const workshopAccess = [
  workshopExists,
  userBelongsToWorkshop,
];

router.post(
  "/workshops/:workshopId/customers",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  createCustomer
);

router.get(
  "/workshops/:workshopId/customers",
  ...workshopAccess,
  getCustomers
);

router.get(
  "/workshops/:workshopId/customers/:customerId",
  ...workshopAccess,
  getCustomerById
);

router.patch(
  "/workshops/:workshopId/customers/:customerId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  updateCustomer
);

router.delete(
  "/workshops/:workshopId/customers/:customerId",
  ...workshopAccess,
  hasWorkshopPermission("MANAGER"),
  deleteCustomer
);

export default router;
