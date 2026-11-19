"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerUser = registerUser;
exports.loginUser = loginUser;
exports.getCurrentUser = getCurrentUser;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = require("../config/database");
async function registerUser(input) {
    const email = input.email.toLowerCase();
    const existingUser = await database_1.prisma.user.findUnique({
        where: { email },
    });
    if (existingUser) {
        throw new Error("EMAIL_ALREADY_EXISTS");
    }
    const passwordHash = await bcryptjs_1.default.hash(input.password, 12);
    return database_1.prisma.user.create({
        data: {
            name: input.name,
            email,
            passwordHash,
        },
        select: {
            id: true,
            name: true,
            email: true,
            createdAt: true,
        },
    });
}
async function loginUser(input) {
    const email = input.email.toLowerCase();
    const user = await database_1.prisma.user.findUnique({
        where: { email },
    });
    if (!user) {
        throw new Error("INVALID_CREDENTIALS");
    }
    const passwordMatches = await bcryptjs_1.default.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
        throw new Error("INVALID_CREDENTIALS");
    }
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
    };
}
async function getCurrentUser(userId) {
    return database_1.prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            name: true,
            email: true,
            memberships: {
                select: {
                    role: true,
                    workshop: {
                        select: {
                            id: true,
                            name: true,
                            slug: true,
                        },
                    },
                },
            },
            ownedWorkshops: {
                select: {
                    id: true,
                    name: true,
                    slug: true,
                },
            },
            createdAt: true,
        },
    });
}
//# sourceMappingURL=auth.service.js.map