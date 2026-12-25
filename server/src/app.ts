import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import inventoryRoutes from "./routes/inventory.routes";
import workOrderRoutes from "./routes/work-order.routes";
import workOrderTaskRoutes from "./routes/work-order-task.routes";
import healthRoutes from "./routes/health.routes";
import authRoutes from "./routes/auth.routes";
import workshopRoutes from "./routes/workshop.routes";
import workOrderAssignmentRoutes from "./routes/work-order-assignment.routes";
import customerRoutes from "./routes/customer.routes";
import supplierRoutes from "./routes/supplier.routes";
import assetRoutes from "./routes/asset.routes";
import maintenanceRoutes from "./routes/maintenance.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import customerAuthRoutes from "./routes/customer-auth.routes";
import { customerPortalRoutes, publicPortalRoutes, staffServiceRequestRoutes } from "./routes/customer-portal.routes";

import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { authRateLimiter, codeRateLimiter, createRateLimiter } from "./middleware/rate-limit.middleware";
import { uuidParams } from "./middleware/validate-params.middleware";

const app = express();

const trustProxy = process.env.TRUST_PROXY;
if (trustProxy !== undefined && trustProxy !== "") {
  const hops = Number(trustProxy);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error("TRUST_PROXY must be a non-negative integer");
  }
  app.set("trust proxy", hops);
}

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

const ID_PARAMS = [
  "workshopId",
  "workOrderId",
  "taskId",
  "itemId",
  "customerId",
  "supplierId",
  "assetId",
  "maintenanceId",
  "requestId",
];

for (const router of [
  workshopRoutes,
  workOrderRoutes,
  inventoryRoutes,
  workOrderAssignmentRoutes,
  workOrderTaskRoutes,
  customerRoutes,
  supplierRoutes,
  assetRoutes,
  maintenanceRoutes,
  dashboardRoutes,
  customerPortalRoutes,
  publicPortalRoutes,
  staffServiceRequestRoutes,
]) {
  uuidParams(router, ID_PARAMS);
}

const customerServiceRequestRateLimiter = createRateLimiter({
  id: "customer-service-request",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many service requests. Please try again later.",
});

app.post("/api/customer/workshops/:workshopId/service-requests", customerServiceRequestRateLimiter);

for (const route of ["register", "login"]) {
  app.post(`/api/auth/${route}`, authRateLimiter);
  app.post(`/api/customer/auth/${route}`, authRateLimiter);
}

for (const route of ["verify-email", "resend-verification", "request-password-reset", "reset-password"]) {
  app.post(`/api/customer/auth/${route}`, codeRateLimiter);
}

app.get("/", (_req, res) => {
  res.json({
    name: "WorkshopOS API",
    version: "1.0.0",
  });
});

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/customer/auth", customerAuthRoutes);
app.use("/api/public", publicPortalRoutes);
app.use("/api/customer", customerPortalRoutes);
app.use("/api", workshopRoutes);
app.use("/api", workOrderRoutes);
app.use("/api", inventoryRoutes);
app.use("/api", workOrderAssignmentRoutes);
app.use("/api", workOrderTaskRoutes);
app.use("/api", customerRoutes);
app.use("/api", supplierRoutes);
app.use("/api", assetRoutes);
app.use("/api", maintenanceRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", staffServiceRequestRoutes);

app.use("/api", notFoundHandler);
app.use(errorHandler);

export default app;
