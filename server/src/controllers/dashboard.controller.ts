import { Request, Response } from "express";
import { getDashboard, getTechnicianPerformance, getInventoryMovementReport, getMaintenanceReport } from "../services/dashboard.service";

export async function getDashboardController(
  req: Request,
  res: Response
) {
  try {
    const dashboard = await getDashboard(
      req.workshop!.id,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    console.error("Dashboard controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve dashboard data",
    });
  }
}

export async function getTechnicianPerformanceController(
  req: Request,
  res: Response
) {
  try {
    const report = await getTechnicianPerformance(req.workshop!.id);

    return res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    console.error("Technician performance report error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve technician performance report",
    });
  }
}


export async function getInventoryMovementReportController(
  req: Request,
  res: Response
) {
  try {
    const report = await getInventoryMovementReport(req.workshop!.id);
    return res.status(200).json({ success: true, data: report });
  } catch (error) {
    console.error("Inventory movement report error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve inventory movement report",
    });
  }
}

export async function getMaintenanceReportController(
  req: Request,
  res: Response
) {
  try {
    const report = await getMaintenanceReport(req.workshop!.id);
    return res.status(200).json({ success: true, data: report });
  } catch (error) {
    console.error("Maintenance report error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve maintenance report",
    });
  }
}
