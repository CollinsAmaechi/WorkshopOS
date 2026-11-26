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

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.get("/", (_req, res) => {
  res.json({
    name: "WorkshopOS API",
    version: "1.0.0",
  });
});

app.use("/api/health", healthRoutes);

// Explicit authentication contexts and API boundaries.
app.use("/api/staff/auth", authRoutes);
app.use("/api/customer/auth", customerAuthRoutes);
app.use("/api/public", publicPortalRoutes);
app.use("/api/customer", customerPortalRoutes);

// All staff modules share a staff-only authentication boundary.
app.use(
  "/api/staff",
  authenticateStaff,
  workshopRoutes,
  workOrderRoutes,
  inventoryRoutes,
  supplyRequestRoutes,
  workOrderAssignmentRoutes,
  workOrderTaskRoutes,
  customerRoutes,
  supplierRoutes,
  assetRoutes,
  maintenanceRoutes,
  dashboardRoutes,
  activityRoutes,
  staffServiceRequestRoutes
);

// Temporary compatibility aliases for existing staff clients.
// These aliases still enforce staff JWT verification and workshop authorization.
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
app.use("/api", staffServiceRequestRoutes);

export default app;

app.use("/api", activityRoutes);
