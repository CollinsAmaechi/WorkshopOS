
import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import {
  createInventoryItemSchema,
  updateInventoryItemSchema,
  createStockMovementSchema,
} from "../validations/inventory.validation";

import {
  createInventoryItem as createInventoryItemService,
  getInventoryItems as getInventoryItemsService,
  getInventoryItemById as getInventoryItemByIdService,
  updateInventoryItem as updateInventoryItemService,
  deleteInventoryItem as deleteInventoryItemService,
  createStockMovement as createStockMovementService,
  getStockMovements as getStockMovementsService,
  InventoryServiceError,
} from "../services/inventory.service";

function handleControllerError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof InventoryServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "An inventory item with this SKU already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        success: false,
        message: "Referenced record does not exist",
      });
    }
  }

  console.error("Inventory controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createInventoryItem(
  req: Request,
  res: Response
) {
  try {
    const input = createInventoryItemSchema.parse(req.body);

    const item = await createInventoryItemService(
      input,
      req.workshop!.id,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Inventory item created successfully",
      data: item,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function getInventoryItems(
  req: Request,
  res: Response
) {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search
        : undefined;

    const lowStock =
      req.query.lowStock === "true";

    const items = await getInventoryItemsService(
      req.workshop!.id,
      { search, lowStock }
    );

    return res.status(200).json({
      success: true,
      message: "Inventory retrieved successfully",
      data: items,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function getInventoryItemById(
  req: Request,
  res: Response
) {
  try {
    const item = await getInventoryItemByIdService(
      req.workshop!.id,
      req.params.itemId
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Inventory item not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Inventory item retrieved successfully",
      data: item,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function updateInventoryItem(
  req: Request,
  res: Response
) {
  try {
    const input = updateInventoryItemSchema.parse(req.body);

    const item = await updateInventoryItemService(
      req.workshop!.id,
      req.params.itemId,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Inventory item updated successfully",
      data: item,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function deleteInventoryItem(
  req: Request,
  res: Response
) {
  try {
    await deleteInventoryItemService(
      req.workshop!.id,
      req.params.itemId,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Inventory item deleted successfully",
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function createStockMovement(
  req: Request,
  res: Response
) {
  try {
    const input = createStockMovementSchema.parse(req.body);

    const result = await createStockMovementService(
      req.workshop!.id,
      req.params.itemId,
      input,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(201).json({
      success: true,
      message: "Stock movement recorded successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}

export async function getStockMovements(
  req: Request,
  res: Response
) {
  try {
    const movements = await getStockMovementsService(
      req.workshop!.id,
      req.params.itemId
    );

    return res.status(200).json({
      success: true,
      message: "Stock movements retrieved successfully",
      data: movements,
    });
  } catch (error) {
    return handleControllerError(error, res);
  }
}
