"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const database_1 = require("../config/database");
const router = (0, express_1.Router)();
router.get("/", async (_req, res) => {
    try {
        await database_1.prisma.$queryRaw `SELECT 1`;
        return res.status(200).json({
            success: true,
            message: "WorkshopOS API is running",
            database: "connected",
            timestamp: new Date().toISOString(),
        });
    }
    catch {
        return res.status(503).json({
            success: false,
            message: "API is running but database is unavailable",
            database: "disconnected",
        });
    }
});
exports.default = router;
//# sourceMappingURL=health.routes.js.map