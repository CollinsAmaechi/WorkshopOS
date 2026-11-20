import { Router } from "express";
import {
  getCustomerAccount,
  loginCustomer,
  logoutCustomer,
  registerCustomerAccount,
} from "../controllers/customer-auth.controller";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";

const router = Router();

router.post("/register", registerCustomerAccount);
router.post("/login", loginCustomer);
router.get("/me", authenticateCustomer, getCustomerAccount);
router.post("/logout", logoutCustomer);

export default router;
