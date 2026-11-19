"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logout = exports.getCurrentUser = exports.login = exports.register = void 0;
const auth_service_1 = require("../services/auth.service");
const auth_validation_1 = require("../validations/auth.validation");
const jwt_1 = require("../utils/jwt");
// POST /api/auth/register
// Register a new user
const register = async (req, res) => {
    try {
        // Validate using Zod schemas
        const { name, email, password } = auth_validation_1.registerSchema.parse(req.body);
        const normalizedEmail = email.toLowerCase();
        const user = await (0, auth_service_1.registerUser)({ name, email: normalizedEmail, password });
        // Generate JWT token
        const token = (0, jwt_1.generateToken)(user.id);
        // Set HTTP-only cookie
        res.cookie("accessToken", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
        res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: user,
        });
    }
    catch (error) {
        if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") {
            return res.status(409).json({
                success: false,
                message: "Email already exists",
            });
        }
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
exports.register = register;
// POST /api/auth/login
// Authenticate user and return JWT token
const login = async (req, res) => {
    try {
        // Validate using Zod schemas
        const { email, password } = auth_validation_1.loginSchema.parse(req.body);
        const normalizedEmail = email.toLowerCase();
        const { id, ...userData } = await (0, auth_service_1.loginUser)({ email: normalizedEmail, password });
        // Generate JWT token
        const token = (0, jwt_1.generateToken)(id);
        // Set HTTP-only cookie
        res.cookie("accessToken", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });
        res.status(200).json({
            success: true,
            message: "User logged in successfully",
            data: userData,
        });
    }
    catch (error) {
        if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
            return res.status(401).json({
                success: false,
                message: "Invalid credentials",
            });
        }
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
exports.login = login;
// GET /api/auth/me
// Get current authenticated user
const getCurrentUser = async (req, res) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }
        const user = await (0, auth_service_1.getCurrentUser)(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }
        res.status(200).json({
            success: true,
            message: "User retrieved successfully",
            data: user,
        });
    }
    catch (error) {
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
exports.getCurrentUser = getCurrentUser;
// POST /api/auth/logout
// Logout user by clearing the authentication cookie
const logout = async (_req, res) => {
    res.cookie("accessToken", "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 0, // Immediately expire the cookie
    });
    res.status(200).json({
        success: true,
        message: "User logged out successfully",
    });
};
exports.logout = logout;
//# sourceMappingURL=auth.controller.js.map