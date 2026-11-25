import { Router } from "express";
import {
  getCustomerAccount,
  loginCustomer,
  logoutCustomer,
  registerCustomerAccount,
  verifyCustomerEmail,
  resendCustomerVerification,
} from "../controllers/customer-auth.controller";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";

const router = Router();

router.post("/register", registerCustomerAccount);
router.post("/verify-email", verifyCustomerEmail);
router.post("/resend-verification", resendCustomerVerification);
router.post("/login", loginCustomer);
router.get("/me", authenticateCustomer, getCustomerAccount);
router.post("/logout", logoutCustomer);

export default router;
