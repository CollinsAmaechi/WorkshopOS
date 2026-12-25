import { Router } from "express";
import { getCustomerSession, loginCustomer, logoutCustomer, registerCustomer } from "../controllers/customer-auth.controller";
import { authenticateCustomer } from "../middleware/customer-auth.middleware";

const router = Router();
router.post("/register", registerCustomer);
router.post("/login", loginCustomer);
router.get("/me", authenticateCustomer, getCustomerSession);
router.post("/logout", logoutCustomer);
export default router;
