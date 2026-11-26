
import { Request, Response } from "express";
import { ZodError } from "zod";

import {
  createCustomerSchema,
  updateCustomerSchema,
} from "../validations/customer.validation";

import {
  CustomerServiceError,
  createCustomer as createCustomerService,
  getCustomers as getCustomersService,
  getCustomerById as getCustomerByIdService,
  updateCustomer as updateCustomerService,
  deleteCustomer as deleteCustomerService,
} from "../services/customer.service";

function handleError(res: Response, error: unknown) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof CustomerServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Customer controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createCustomer(req: Request, res: Response) {
  try {
    const input = createCustomerSchema.parse(req.body);

    const customer = await createCustomerService(
      req.workshop!.id,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Customer created successfully",
      data: customer,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getCustomers(req: Request, res: Response) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;

    const customers = await getCustomersService(
      req.workshop!.id,
      search
    );

    return res.status(200).json({
      success: true,
      data: customers,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getCustomerById(req: Request, res: Response) {
  try {
    const customer = await getCustomerByIdService(
      req.workshop!.id,
      req.params.customerId
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: customer,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateCustomer(req: Request, res: Response) {
  try {
    const input = updateCustomerSchema.parse(req.body);

    const customer = await updateCustomerService(
      req.workshop!.id,
      req.params.customerId,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Customer updated successfully",
      data: customer,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function deleteCustomer(req: Request, res: Response) {
  try {
    await deleteCustomerService(
      req.workshop!.id,
      req.params.customerId,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (error) {
    return handleError(res, error);
  }
}
