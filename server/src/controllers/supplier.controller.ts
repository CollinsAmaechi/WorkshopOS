
import { Request, Response } from "express";
import { ZodError } from "zod";

import {
  createSupplierSchema,
  updateSupplierSchema,
} from "../validations/supplier.validation";

import {
  SupplierServiceError,
  createSupplier as createSupplierService,
  getSuppliers as getSuppliersService,
  getSupplierById as getSupplierByIdService,
  updateSupplier as updateSupplierService,
  deleteSupplier as deleteSupplierService,
} from "../services/supplier.service";

function handleError(res: Response, error: unknown) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof SupplierServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Supplier controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createSupplier(req: Request, res: Response) {
  try {
    const input = createSupplierSchema.parse(req.body);

    const supplier = await createSupplierService(
      req.workshop!.id,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Supplier created successfully",
      data: supplier,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getSuppliers(req: Request, res: Response) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;

    const suppliers = await getSuppliersService(
      req.workshop!.id,
      search
    );

    return res.status(200).json({
      success: true,
      data: suppliers,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getSupplierById(req: Request, res: Response) {
  try {
    const supplier = await getSupplierByIdService(
      req.workshop!.id,
      req.params.supplierId
    );

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: supplier,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateSupplier(req: Request, res: Response) {
  try {
    const input = updateSupplierSchema.parse(req.body);

    const supplier = await updateSupplierService(
      req.workshop!.id,
      req.params.supplierId,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Supplier updated successfully",
      data: supplier,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function deleteSupplier(req: Request, res: Response) {
  try {
    await deleteSupplierService(
      req.workshop!.id,
      req.params.supplierId,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Supplier deleted successfully",
    });
  } catch (error) {
    return handleError(res, error);
  }
}
