"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
const jwt_1 = require("../utils/jwt");
function authenticate(req, res, next) {
    const token = req.cookies?.accessToken;
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Authentication required",
        });
    }
    try {
        const decoded = (0, jwt_1.verifyToken)(token);
        req.user = {
            id: decoded.sub,
        };
        next();
    }
    catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token",
        });
    }
}
//# sourceMappingURL=auth.middleware.js.map