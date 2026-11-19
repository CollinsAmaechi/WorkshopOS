"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const inventory_routes_1 = __importDefault(require("./routes/inventory.routes"));
const work_order_routes_1 = __importDefault(require("./routes/work-order.routes"));
const work_order_task_routes_1 = __importDefault(require("./routes/work-order-task.routes"));
const health_routes_1 = __importDefault(require("./routes/health.routes"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const workshop_routes_1 = __importDefault(require("./routes/workshop.routes"));
const work_order_assignment_routes_1 = __importDefault(require("./routes/work-order-assignment.routes"));
const app = (0, express_1.default)();
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
}));
app.use(express_1.default.json());
app.use((0, cookie_parser_1.default)());
app.get("/", (_req, res) => {
    res.json({
        name: "WorkshopOS API",
        version: "1.0.0",
    });
});
app.use("/api/health", health_routes_1.default);
app.use("/api/auth", auth_routes_1.default);
app.use("/api", workshop_routes_1.default);
app.use("/api", work_order_routes_1.default);
app.use("/api", inventory_routes_1.default);
app.use("/api", work_order_assignment_routes_1.default);
app.use("/api", work_order_task_routes_1.default);
exports.default = app;
//# sourceMappingURL=app.js.map