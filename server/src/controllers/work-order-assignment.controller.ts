
import { Request, Response } from "express";
import {
  Prisma,
  TechWorkOrderAssignmentRequestStatus,
} from "@prisma/client";
import { ZodError } from "zod";

import {
  requestWorkOrder as requestWorkOrderService,
  getMyAssignmentRequests as getMyAssignmentRequestsService,
  getAssignmentRequests as getAssignmentRequestsService,
  approveAssignmentRequest as approveAssignmentRequestService,
  rejectAssignmentRequest as rejectAssignmentRequestService,
  AssignmentRequestError,
} from "../services/work-order-assignment.service";

function handleError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof AssignmentRequestError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "A conflicting record already exists",
      });
    }
  }

  console.error("Assignment request controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

// POST: Technician requests to work on a work order.
export async function requestWorkOrder(
  req: Request,
  res: Response
) {
  try {
    const request = await requestWorkOrderService(
      req.workshop!.id,
      req.params.workOrderId,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Work order assignment requested successfully",
      data: request,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// GET: Technician views their own requests.
export async function getMyAssignmentRequests(
  req: Request,
  res: Response
) {
  try {
    const requests = await getMyAssignmentRequestsService(
      req.workshop!.id,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Your assignment requests retrieved successfully",
      data: requests,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// GET: OWNER/MANAGER views workshop assignment requests.
export async function getAssignmentRequests(
  req: Request,
  res: Response
) {
  try {
    const status = req.query.status;

    if (
      status !== undefined &&
      (typeof status !== "string" ||
        !Object.values(TechWorkOrderAssignmentRequestStatus).includes(
          status as TechWorkOrderAssignmentRequestStatus
        ))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment request status",
      });
    }

    const requests = await getAssignmentRequestsService(
      req.workshop!.id,
      status as
        | TechWorkOrderAssignmentRequestStatus
        | undefined
    );

    return res.status(200).json({
      success: true,
      message: "Assignment requests retrieved successfully",
      data: requests,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// PATCH: OWNER/MANAGER approves a request.
export async function approveAssignmentRequest(
  req: Request,
  res: Response
) {
  try {
    const workOrder = await approveAssignmentRequestService(
      req.workshop!.id,
      req.params.requestId,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Assignment request approved successfully",
      data: workOrder,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

// PATCH: OWNER/MANAGER rejects a request.
export async function rejectAssignmentRequest(
  req: Request,
  res: Response
) {
  try {
    await rejectAssignmentRequestService(
      req.workshop!.id,
      req.params.requestId,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Assignment request rejected successfully",
    });
  } catch (error) {
    return handleError(error, res);
  }
}
