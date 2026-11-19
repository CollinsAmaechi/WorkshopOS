
import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import {
  createWorkshopSchema,
  createWorkshopMembershipSchema,
} from "../validations/workshop.validation";

import {
  createWorkshop as createWorkshopService,
  getWorkshopById as getWorkshopByIdService,
  getWorkshops as getWorkshopsService,
  createWorkshopMembership as createWorkshopMembershipService,
  getWorkshopMemberships as getWorkshopMembershipsService,
} from "../services/workshop.service";

const handleControllerError = (res: Response, error: unknown) => {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return res.status(409).json({
      success: false,
      message: "This record already exists",
    });
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  ) {
    return res.status(404).json({
      success: false,
      message: "Referenced user or workshop was not found",
    });
  }

  console.error("Workshop controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

export const createWorkshop = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { name } = createWorkshopSchema.parse(req.body);

    const workshop = await createWorkshopService(
      { name },
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: "Workshop created successfully",
      data: workshop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const getWorkshops = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const workshops = await getWorkshopsService(req.user.id);

    return res.status(200).json({
      success: true,
      message: "Workshops retrieved successfully",
      data: workshops,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const getWorkshopById = async (req: Request, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { workshopId } = req.params;

    if (!workshopId) {
      return res.status(400).json({
        success: false,
        message: "Workshop ID required",
      });
    }

    const workshop = await getWorkshopByIdService(workshopId);

    if (!workshop) {
      return res.status(404).json({
        success: false,
        message: "Workshop not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Workshop retrieved successfully",
      data: workshop,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const createWorkshopMembership = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { workshopId } = req.params;

    if (!workshopId) {
      return res.status(400).json({
        success: false,
        message: "Workshop ID required",
      });
    }

    const { userId, role } = createWorkshopMembershipSchema.parse(
      req.body
    );

    const membership = await createWorkshopMembershipService(
      { userId, role },
      workshopId
    );

    return res.status(201).json({
      success: true,
      message: "Workshop member added successfully",
      data: membership,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const getWorkshopMemberships = async (
  req: Request,
  res: Response
) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const { workshopId } = req.params;

    if (!workshopId) {
      return res.status(400).json({
        success: false,
        message: "Workshop ID required",
      });
    }

    const memberships = await getWorkshopMembershipsService(workshopId);

    return res.status(200).json({
      success: true,
      message: "Workshop memberships retrieved successfully",
      data: memberships,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};
