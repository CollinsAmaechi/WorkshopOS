import { Router } from "express";
import { register, login, getCurrentUser, logout, verifyEmail, resendVerification } from "../controllers/auth.controller";
import { authenticate } from "../middleware/auth.middleware";
import { staffPasswordReset } from "../controllers/password-reset.controller";

const router = Router();

// POST /api/auth/register
// Register a new user
router.post("/register", register);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", resendVerification);
router.post("/request-password-reset", staffPasswordReset.request);
router.post("/reset-password", staffPasswordReset.complete);

// POST /api/auth/login
// Authenticate user and return JWT token
router.post("/login", login);

// GET /api/auth/me
// Get current authenticated user
router.get("/me", authenticate, getCurrentUser);

// POST /api/auth/logout
// Logout user by clearing the authentication cookie
router.post("/logout", logout);

export default router;