
import { Request, Response } from "express";
import { ZodError } from "zod";
import { MaintenanceStatus } from "@prisma/client";

import {
  createMaintenanceSchema,
  updateMaintenanceSchema,
  updateMaintenanceStatusSchema,
} from "../validations/maintenance.validation";

import {
  MaintenanceServiceError,
  createMaintenance as createMaintenanceService,
  getMaintenanceRecords as getMaintenanceRecordsService,
  getMaintenanceById as getMaintenanceByIdService,
  updateMaintenance as updateMaintenanceService,
  updateMaintenanceStatus as updateMaintenanceStatusService,
} from "../services/maintenance.service";

function handleError(res: Response, error: unknown) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof MaintenanceServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Maintenance controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createMaintenance(req: Request, res: Response) {
  try {
    const input = createMaintenanceSchema.parse(req.body);

    const record = await createMaintenanceService(
      req.workshop!.id,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Maintenance record created successfully",
      data: record,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getMaintenanceRecords(
  req: Request,
  res: Response
) {
  try {
    const assetId =
      typeof req.query.assetId === "string"
        ? req.query.assetId
        : undefined;

    if (assetId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assetId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid asset ID",
      });
    }

    let status: MaintenanceStatus | undefined;

    if (typeof req.query.status === "string") {
      if (
        !Object.values(MaintenanceStatus).includes(
          req.query.status as MaintenanceStatus
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid maintenance status",
        });
      }

      status = req.query.status as MaintenanceStatus;
    }

    const records = await getMaintenanceRecordsService(
      req.workshop!.id,
      req.user!.id,
      req.userMembership!.role,
      { assetId, status }
    );

    return res.status(200).json({
      success: true,
      data: records,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getMaintenanceById(
  req: Request,
  res: Response
) {
  try {
    const record = await getMaintenanceByIdService(
      req.workshop!.id,
      req.params.maintenanceId,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(200).json({
      success: true,
      data: record,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateMaintenance(
  req: Request,
  res: Response
) {
  try {
    const input = updateMaintenanceSchema.parse(req.body);

    const record = await updateMaintenanceService(
      req.workshop!.id,
      req.params.maintenanceId,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Maintenance record updated successfully",
      data: record,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateMaintenanceStatus(
  req: Request,
  res: Response
) {
  try {
    const input = updateMaintenanceStatusSchema.parse(req.body);

    const record = await updateMaintenanceStatusService(
      req.workshop!.id,
      req.params.maintenanceId,
      input.status,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(200).json({
      success: true,
      message: "Maintenance status updated successfully",
      data: record,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
