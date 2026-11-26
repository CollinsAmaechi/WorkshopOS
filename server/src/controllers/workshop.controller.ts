
import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import {
  createWorkshopSchema,
  createWorkshopInvitationSchema,
  acceptWorkshopInvitationSchema,
} from "../validations/workshop.validation";

import {
  createWorkshop as createWorkshopService,
  getWorkshopById as getWorkshopByIdService,
  getWorkshops as getWorkshopsService,
  createWorkshopInvitation as createWorkshopInvitationService,
  acceptWorkshopInvitation as acceptWorkshopInvitationService,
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

  if (error instanceof Error) {
    const invitationErrors: Record<string, { status: number; message: string }> = {
      INVALID_INVITATION: {
        status: 404,
        message: "Invitation code is invalid",
      },
      INVITATION_ALREADY_USED: {
        status: 409,
        message: "Invitation code has already been used",
      },
      INVITATION_EXPIRED: {
        status: 410,
        message: "Invitation code has expired",
      },
      ALREADY_WORKSHOP_MEMBER: {
        status: 409,
        message: "You are already a member of this workshop",
      },
      INVITATION_UNAVAILABLE: {
        status: 409,
        message: "Invitation is no longer available",
      },
      INVITATION_ROLE_MISMATCH: {
        status: 400,
        message: "This invitation was not issued for the selected role. Check the role or ask the workshop owner for a matching invitation.",
      },
    };

    const invitationError = invitationErrors[error.message];

    if (invitationError) {
      return res.status(invitationError.status).json({
        success: false,
        message: invitationError.message,
      });
    }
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

export const createWorkshopInvitation = async (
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

    const input = createWorkshopInvitationSchema.parse(req.body);

    const invitation = await createWorkshopInvitationService(
      input,
      workshopId,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      message: "Workshop invitation created successfully",
      data: invitation,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const acceptWorkshopInvitation = async (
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

    const { code, role } = acceptWorkshopInvitationSchema.parse(req.body);

    const membership = await acceptWorkshopInvitationService(
      code,
      req.user.id,
      role
    );

    return res.status(201).json({
      success: true,
      message: "You have successfully joined the workshop",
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
