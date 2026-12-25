import { Router } from "express";
import {
  completeCustomerPasswordReset,
  getCustomerSession,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
  requestCustomerPasswordReset,
  resendCustomerVerification,
  verifyCustomerEmail,
} from "../controllers/customer-auth.controller";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";

const router = Router();
router.post("/register", registerCustomer);
router.post("/login", loginCustomer);
router.post("/verify-email", verifyCustomerEmail);
router.post("/resend-verification", resendCustomerVerification);
router.post("/request-password-reset", requestCustomerPasswordReset);
router.post("/reset-password", completeCustomerPasswordReset);
router.get("/me", authenticateCustomer, getCustomerSession);
router.post("/logout", logoutCustomer);
export default router;
