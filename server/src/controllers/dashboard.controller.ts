import { Request, Response } from "express";
import { getDashboard } from "../services/dashboard.service";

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
    const report = await import("../services/dashboard.service").then(
      ({ getTechnicianPerformance }) =>
        getTechnicianPerformance(req.workshop!.id)
    );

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
