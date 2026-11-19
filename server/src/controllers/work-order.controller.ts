
import { Request, Response } from "express";
import { Prisma, Role } from "@prisma/client";
import { ZodError } from "zod";

import {
  createWorkOrderSchema,
  updateWorkOrderSchema,
  updateWorkOrderStatusSchema,
} from "../validations/work-order.validation";

import {
  createWorkOrder as createWorkOrderService,
  getWorkOrders as getWorkOrdersService,
  getWorkOrderById as getWorkOrderByIdService,
  updateWorkOrder as updateWorkOrderService,
  updateWorkOrderStatus as updateWorkOrderStatusService,
  deleteWorkOrder as deleteWorkOrderService,
  WorkOrderServiceError,
} from "../services/work-order.service";

function handleControllerError(
  error: unknown,
  res: Response
) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof WorkOrderServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError
  ) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "A conflicting record already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        success: false,
        message: "Referenced record does not exist",
      });
    }
  }

  console.error("Work order controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createWorkOrder(
  req: Request,
  res: Response
) {
  try {
    const input = createWorkOrderSchema.parse(req.body);

    const workOrder = await createWorkOrderService(
      input,
      req.workshop!.id
    );

    return res.status(201).json({
      success: true,
      message: "Work order created successfully",
      data: workOrder,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function getWorkOrders(
  req: Request,
  res: Response
) {
  try {
    const workOrders = await getWorkOrdersService(
      req.workshop!.id,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(200).json({
      success: true,
      message: "Work orders retrieved successfully",
      data: workOrders,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function getWorkOrderById(
  req: Request,
  res: Response
) {
  try {
    const workOrder = await getWorkOrderByIdService(
      req.workshop!.id,
      req.params.workOrderId
    );

    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: "Work order not found",
      });
    }

    // Technicians cannot view another technician's assigned work.
    if (
      req.userMembership!.role === Role.TECHNICIAN &&
      workOrder.assignedToId !== null &&
      workOrder.assignedToId !== req.user!.id
    ) {
      return res.status(404).json({
        success: false,
        message: "Work order not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Work order retrieved successfully",
      data: workOrder,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function updateWorkOrder(
  req: Request,
  res: Response
) {
  try {
    const input = updateWorkOrderSchema.parse(req.body);

    const workOrder = await updateWorkOrderService(
      req.workshop!.id,
      req.params.workOrderId,
      input
    );

    return res.status(200).json({
      success: true,
      message: "Work order updated successfully",
      data: workOrder,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function updateWorkOrderStatus(
  req: Request,
  res: Response
) {
  try {
    const { status } = updateWorkOrderStatusSchema.parse(
      req.body
    );

    const existing = await getWorkOrderByIdService(
      req.workshop!.id,
      req.params.workOrderId
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Work order not found",
      });
    }

    // Technicians can change the status of their own assigned jobs only.
    if (
      req.userMembership!.role === Role.TECHNICIAN &&
      existing.assignedToId !== req.user!.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update work orders assigned to you",
      });
    }

    const workOrder = await updateWorkOrderStatusService(
      req.workshop!.id,
      req.params.workOrderId,
      status
    );

    return res.status(200).json({
      success: true,
      message: "Work order status updated successfully",
      data: workOrder,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function deleteWorkOrder(
  req: Request,
  res: Response
) {
  try {
    await deleteWorkOrderService(
      req.workshop!.id,
      req.params.workOrderId
    );

    return res.status(200).json({
      success: true,
      message: "Work order deleted successfully",
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}
