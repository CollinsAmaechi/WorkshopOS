
import { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/database";

const isValidWorkshopId = (id: string) => {
  return z.string().uuid().safeParse(id).success;
};

export const workshopExists = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { workshopId } = req.params;

    if (!workshopId || !isValidWorkshopId(workshopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workshop ID",
      });
    }

    const workshop = await prisma.workshop.findUnique({
      where: { id: workshopId },
    });

    if (!workshop) {
      return res.status(404).json({
        success: false,
        message: "Workshop not found",
      });
    }

    req.workshop = workshop;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const userBelongsToWorkshop = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const workshopId = req.params.workshopId;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!workshopId || !isValidWorkshopId(workshopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workshop ID",
      });
    }

    const membership = await prisma.workshopMembership.findFirst({
      where: {
        userId,
        workshopId,
      },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Access denied: You do not belong to this workshop",
      });
    }

    req.userMembership = membership;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const hasWorkshopPermission = (requiredRole: Role) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const membership = req.userMembership;

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Workshop membership required",
      });
    }

    const permissions: Record<Role, Role[]> = {
      OWNER: ["OWNER", "MANAGER", "TECHNICIAN", "STOREKEEPER"],
      MANAGER: ["MANAGER", "TECHNICIAN", "STOREKEEPER"],
      TECHNICIAN: ["TECHNICIAN"],
      STOREKEEPER: ["STOREKEEPER"],
    };

    if (!permissions[membership.role].includes(requiredRole)) {
      return res.status(403).json({
        success: false,
        message: "Insufficient workshop permissions",
      });
    }

    return next();
  };
};
