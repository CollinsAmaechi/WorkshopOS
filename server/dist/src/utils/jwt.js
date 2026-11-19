"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateToken = generateToken;
exports.verifyToken = verifyToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const JWT_SECRET = process.env.JWT_SECRET || "";
if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from environment variables");
}
function generateToken(userId) {
    const options = {
        expiresIn: "7d",
    };
    return jsonwebtoken_1.default.sign({ sub: userId }, JWT_SECRET, options);
}
function verifyToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, JWT_SECRET);
    if (typeof decoded === "string" || typeof decoded.sub !== "string") {
        throw new Error("Invalid authentication token");
    }
    return decoded;
}
//# sourceMappingURL=jwt.js.map