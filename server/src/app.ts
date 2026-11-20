import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import inventoryRoutes from "./routes/inventory.routes";
import workOrderRoutes from "./routes/work-order.routes";
import workOrderTaskRoutes from "./routes/work-order-task.routes";
import healthRoutes from "./routes/health.routes";
import authRoutes from "./routes/auth.routes";
import customerAuthRoutes from "./routes/customer-auth.routes";
import customerPortalRoutes from "./routes/customer-portal.routes";
import workshopRoutes from "./routes/workshop.routes";
import workOrderAssignmentRoutes from "./routes/work-order-assignment.routes";
import customerRoutes from "./routes/customer.routes";
import supplierRoutes from "./routes/supplier.routes";
import assetRoutes from "./routes/asset.routes";
import maintenanceRoutes from "./routes/maintenance.routes";
import dashboardRoutes from "./routes/dashboard.routes";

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
app.use("/api/auth", authRoutes);
app.use("/api/customer-auth", customerAuthRoutes);
app.use("/api", customerPortalRoutes);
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

export default app;
