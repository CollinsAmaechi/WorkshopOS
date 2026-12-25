import type { Request, Response } from "express";
import { ZodError } from "zod";
import {
  cancelCustomerServiceRequest,
  createCustomerServiceRequest,
  discoverWorkshops,
  getCustomerServiceRequests,
  getWorkshopServiceRequests,
  reviewWorkshopServiceRequest,
  CustomerPortalError,
} from "../services/customer-portal.service";
import { createServiceRequestSchema, reviewServiceRequestSchema } from "../validations/customer-auth.validation";

function handleError(error: unknown, res: Response) {
  if (error instanceof ZodError) return res.status(400).json({ success: false, message: "Invalid request data." });
  if (error instanceof CustomerPortalError) return res.status(error.statusCode).json({ success: false, message: error.message });
  return res.status(500).json({ success: false, message: "Unable to process the request." });
}

export async function listPublicWorkshops(req: Request, res: Response) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const data = await discoverWorkshops(search);
    return res.status(200).json({ success: true, message: "Workshops retrieved.", data });
  } catch (error) { return handleError(error, res); }
}

export async function submitServiceRequest(req: Request, res: Response) {
  try {
    const input = createServiceRequestSchema.parse(req.body);
    const data = await createCustomerServiceRequest(req.params.workshopId, req.customer!.id, input);
    return res.status(201).json({ success: true, message: "Service request submitted.", data });
  } catch (error) { return handleError(error, res); }
}

export async function listCustomerServiceRequests(req: Request, res: Response) {
  try {
    const data = await getCustomerServiceRequests(req.customer!.id);
    return res.status(200).json({ success: true, message: "Service requests retrieved.", data });
  } catch (error) { return handleError(error, res); }
}

export async function cancelServiceRequest(req: Request, res: Response) {
  try {
    const data = await cancelCustomerServiceRequest(req.params.requestId, req.customer!.id);
    return res.status(200).json({ success: true, message: "Service request cancelled.", data });
  } catch (error) { return handleError(error, res); }
}

export async function listWorkshopServiceRequests(req: Request, res: Response) {
  try {
    const data = await getWorkshopServiceRequests(req.workshop!.id);
    return res.status(200).json({ success: true, message: "Workshop service requests retrieved.", data });
  } catch (error) { return handleError(error, res); }
}

export async function reviewServiceRequest(req: Request, res: Response) {
  try {
    const input = reviewServiceRequestSchema.parse(req.body);
    const data = await reviewWorkshopServiceRequest(req.workshop!.id, req.params.requestId, input);
    return res.status(200).json({ success: true, message: "Service request reviewed.", data });
  } catch (error) { return handleError(error, res); }
}
