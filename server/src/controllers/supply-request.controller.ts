import { Request, Response } from "express";
import { ZodError } from "zod";
import { SupplyRequestStatus } from "@prisma/client";
import {
  createSupplyRequestSchema,
  reviewSupplyRequestSchema,
} from "../validations/supply-request.validation";
import {
  createSupplyRequest as createSupplyRequestService,
  getSupplyRequests as getSupplyRequestsService,
  getSupplyRequestById as getSupplyRequestByIdService,
  reviewSupplyRequest as reviewSupplyRequestService,
  issueSupplyRequest as issueSupplyRequestService,
  SupplyRequestServiceError,
} from "../services/supply-request.service";

function handleError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    return res.status(400).json({ success: false, message: "Validation failed", errors: error.issues });
  }
  if (error instanceof SupplyRequestServiceError) {
    return res.status(error.statusCode).json({ success: false, message: error.message });
  }
  console.error("Supply request controller error:", error);
  return res.status(500).json({ success: false, message: "Internal server error" });
}

export async function createSupplyRequest(req: Request, res: Response) {
  try {
    const input = createSupplyRequestSchema.parse(req.body);
    const result = await createSupplyRequestService(
      req.workshop!.id, req.params.workOrderId, req.user!.id,
      req.userMembership!.role, input
    );
    return res.status(201).json({ success: true, message: "Supply request submitted successfully", data: result });
  } catch (error) { return handleError(error, res); }
}

export async function getSupplyRequests(req: Request, res: Response) {
  try {
    const status = typeof req.query.status === "string" &&
      Object.values(SupplyRequestStatus).includes(req.query.status as SupplyRequestStatus)
      ? req.query.status as SupplyRequestStatus
      : undefined;
    if (req.query.status && !status) {
      return res.status(400).json({ success: false, message: "Invalid supply request status" });
    }
    const result = await getSupplyRequestsService(
      req.workshop!.id, req.userMembership!.role, req.user!.id, status
    );
    return res.status(200).json({ success: true, message: "Supply requests retrieved successfully", data: result });
  } catch (error) { return handleError(error, res); }
}

export async function getSupplyRequestById(req: Request, res: Response) {
  try {
    const result = await getSupplyRequestByIdService(
      req.workshop!.id, req.params.requestId, req.userMembership!.role, req.user!.id
    );
    return res.status(200).json({ success: true, message: "Supply request retrieved successfully", data: result });
  } catch (error) { return handleError(error, res); }
}

export async function reviewSupplyRequest(req: Request, res: Response) {
  try {
    const input = reviewSupplyRequestSchema.parse(req.body);
    const result = await reviewSupplyRequestService(
      req.workshop!.id, req.params.requestId, req.user!.id, req.userMembership!.role, input
    );
    return res.status(200).json({ success: true, message: "Supply request reviewed successfully", data: result });
  } catch (error) { return handleError(error, res); }
}

export async function issueSupplyRequest(req: Request, res: Response) {
  try {
    const result = await issueSupplyRequestService(
      req.workshop!.id, req.params.requestId, req.user!.id, req.userMembership!.role
    );
    return res.status(200).json({ success: true, message: "Supply request issued successfully", data: result });
  } catch (error) { return handleError(error, res); }
}
