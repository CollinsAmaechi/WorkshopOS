import { Request, Response } from "express";
import { ZodError } from "zod";
import {
  cancelCustomerServiceRequest as cancelRequest,
  createCustomerServiceRequest as createRequest,
  discoverWorkshops as discoverWorkshopsService,
  getCustomerServiceRequests as getCustomerRequests,
  getCustomerAccountProfile as getAccountProfile,
  getCustomerWorkshopProfile as getWorkshopProfile,
  upsertCustomerWorkshopProfile as saveWorkshopProfile,
  getPublicWorkshopTechnicians as getTechnicians,
  getWorkshopServiceRequests as getWorkshopRequests,
  getWorkshopServiceRequestById as getWorkshopRequestById,
  reviewWorkshopServiceRequest as reviewRequest,
  CustomerPortalError,
} from "../services/customer-portal.service";
import {
  createServiceRequestSchema,
  reviewServiceRequestSchema,
} from "../validations/service-request.validation";
import { customerWorkshopProfileSchema } from "../validations/customer-profile.validation";

function handleError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof CustomerPortalError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Customer portal error:", error);
  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function discoverWorkshops(_req: Request, res: Response) {
  try {
    const search = typeof _req.query.search === "string" ? _req.query.search : undefined;
    const workshops = await discoverWorkshopsService(search);
    return res.status(200).json({
      success: true,
      message: "Workshops retrieved successfully",
      data: workshops,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getPublicWorkshopTechnicians(req: Request, res: Response) {
  try {
    const technicians = await getTechnicians(req.params.workshopId);
    return res.status(200).json({
      success: true,
      message: "Workshop technicians retrieved successfully",
      data: technicians,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function createCustomerServiceRequest(req: Request, res: Response) {
  try {
    const input = createServiceRequestSchema.parse(req.body);
    const serviceRequest = await createRequest(
      req.params.workshopId,
      req.customer!.id,
      input
    );

    return res.status(201).json({
      success: true,
      message: "Service request submitted successfully",
      data: serviceRequest,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getCustomerServiceRequests(req: Request, res: Response) {
  try {
    const requests = await getCustomerRequests(req.customer!.id);
    return res.status(200).json({
      success: true,
      message: "Your service requests were retrieved successfully",
      data: requests,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function cancelCustomerServiceRequest(req: Request, res: Response) {
  try {
    const request = await cancelRequest(req.params.requestId, req.customer!.id);
    return res.status(200).json({
      success: true,
      message: "Service request cancelled successfully",
      data: request,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getWorkshopServiceRequests(req: Request, res: Response) {
  try {
    const requests = await getWorkshopRequests(req.workshop!.id);
    return res.status(200).json({
      success: true,
      message: "Workshop service requests retrieved successfully",
      data: requests,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getWorkshopServiceRequestById(req: Request, res: Response) {
  try {
    const request = await getWorkshopRequestById(
      req.workshop!.id,
      req.params.requestId
    );
    return res.status(200).json({
      success: true,
      message: "Service request retrieved successfully",
      data: request,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function reviewWorkshopServiceRequest(req: Request, res: Response) {
  try {
    const input = reviewServiceRequestSchema.parse(req.body);
    const result = await reviewRequest(
      req.workshop!.id,
      req.params.requestId,
      input,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Service request reviewed successfully",
      data: result,
    });
  } catch (error) {
    return handleError(error, res);
  }
}


export async function getCustomerProfile(req: Request, res: Response) {
  try {
    const profile = await getAccountProfile(req.customer!.id);
    return res.status(200).json({
      success: true,
      message: "Customer profile retrieved successfully",
      data: profile,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getCustomerWorkshopProfile(req: Request, res: Response) {
  try {
    const profile = await getWorkshopProfile(
      req.params.workshopId,
      req.customer!.id
    );
    return res.status(200).json({
      success: true,
      message: "Workshop customer profile retrieved successfully",
      data: profile,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function saveCustomerWorkshopProfile(req: Request, res: Response) {
  try {
    const input = customerWorkshopProfileSchema.parse(req.body);
    const profile = await saveWorkshopProfile(
      req.params.workshopId,
      req.customer!.id,
      input
    );
    return res.status(200).json({
      success: true,
      message: "Workshop customer profile saved successfully",
      data: profile,
    });
  } catch (error) {
    return handleError(error, res);
  }
}
