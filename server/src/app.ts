import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import inventoryRoutes from "./routes/inventory.routes";
import supplyRequestRoutes from "./routes/supply-request.routes";
import workOrderRoutes from "./routes/work-order.routes";
import workOrderTaskRoutes from "./routes/work-order-task.routes";
import healthRoutes from "./routes/health.routes";
import authRoutes from "./routes/auth.routes";
import customerAuthRoutes from "./routes/customer-auth.routes";
import workshopRoutes from "./routes/workshop.routes";
import workOrderAssignmentRoutes from "./routes/work-order-assignment.routes";
import customerRoutes from "./routes/customer.routes";
import supplierRoutes from "./routes/supplier.routes";
import assetRoutes from "./routes/asset.routes";
import maintenanceRoutes from "./routes/maintenance.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import activityRoutes from "./routes/activity.routes";
import {
  customerPortalRoutes,
  publicPortalRoutes,
  staffServiceRequestRoutes,
} from "./routes/customer-portal.routes";
import { authenticateStaff } from "./middleware/auth.middleware";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { authRateLimiter, codeRateLimiter } from "./middleware/rate-limit.middleware";
import { uuidParams } from "./middleware/validate-params.middleware";

const app = express();

// Behind a reverse proxy (Cloudflare, Render, Railway...) set TRUST_PROXY to the
// number of proxy hops (for example 1) so req.ip, and the rate limiter, see the
// real client address instead of the proxy's.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(hops) ? hops : process.env.TRUST_PROXY);
}

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

const ID_PARAMS = [
  "workshopId", "workOrderId", "taskId", "itemId", "customerId",
  "supplierId", "assetId", "maintenanceId", "requestId",
];
for (const router of [
  workshopRoutes, workOrderRoutes, inventoryRoutes, supplyRequestRoutes,
  workOrderAssignmentRoutes, workOrderTaskRoutes, customerRoutes, supplierRoutes,
  assetRoutes, maintenanceRoutes, dashboardRoutes, activityRoutes,
  staffServiceRequestRoutes, customerPortalRoutes, publicPortalRoutes,
]) uuidParams(router, ID_PARAMS);

const AUTH_PREFIXES = ["/api/staff/auth", "/api/auth", "/api/customer/auth", "/api/customer-auth"];
for (const prefix of AUTH_PREFIXES) {
  for (const route of ["register", "login", "resend-verification", "request-password-reset"]) {
    app.post(`${prefix}/${route}`, authRateLimiter);
  }
  for (const route of ["verify-email", "reset-password"]) {
    app.post(`${prefix}/${route}`, codeRateLimiter);
  }
}
app.post("/api/staff/invitations/accept", codeRateLimiter);
app.post("/api/invitations/accept", codeRateLimiter);

app.get("/", (_req, res) => res.json({ name: "WorkshopOS API", version: "1.0.0" }));
app.use("/api/health", healthRoutes);
app.use("/api/staff/auth", authRoutes);
app.use("/api/customer/auth", customerAuthRoutes);
app.use("/api/public", publicPortalRoutes);
app.use("/api/customer", customerPortalRoutes);
app.use("/api/staff", authenticateStaff, workshopRoutes, workOrderRoutes,
  inventoryRoutes, supplyRequestRoutes, workOrderAssignmentRoutes, workOrderTaskRoutes,
  customerRoutes, supplierRoutes, assetRoutes, maintenanceRoutes, dashboardRoutes,
  activityRoutes, staffServiceRequestRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/customer-auth", customerAuthRoutes);
app.use("/api", workshopRoutes);
app.use("/api", workOrderRoutes);
app.use("/api", inventoryRoutes);
app.use("/api", supplyRequestRoutes);
app.use("/api", workOrderAssignmentRoutes);
app.use("/api", workOrderTaskRoutes);
app.use("/api", customerRoutes);
app.use("/api", supplierRoutes);
app.use("/api", assetRoutes);
app.use("/api", maintenanceRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", activityRoutes);
app.use("/api", staffServiceRequestRoutes);

app.use("/api", notFoundHandler);
app.use(errorHandler);

export default app;
