import { Request, Response } from "express";
import { getWorkshopActivity } from "../services/activity.service";

export async function getWorkshopActivityController(
  req: Request,
  res: Response
) {
  const pageValue = req.query.page;
  const pageSizeValue = req.query.pageSize;
  const page = pageValue === undefined ? 1 : Number(pageValue);
  const pageSize = pageSizeValue === undefined ? 20 : Number(pageSizeValue);

  if (
    !Number.isInteger(page) || page < 1 ||
    !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "page must be a positive integer and pageSize must be between 1 and 100",
    });
  }

  try {
    const result = await getWorkshopActivity(req.workshop!.id, page, pageSize);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error("Workshop activity history error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve workshop activity history",
    });
  }
}
