
import { Role, Prisma } from "@prisma/client";

import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from "../validations/customer.validation";

import { prisma } from "../config/database";

export class CustomerServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "CustomerServiceError";
  }
}

function assertCustomerWritePermission(role: Role) {
  if (role !== Role.OWNER && role !== Role.MANAGER) {
    throw new CustomerServiceError(
      "Only owners and managers can manage customers",
      403
    );
  }
}

const customerInclude = {
  _count: {
    select: {
      workOrders: true,
    },
  },
} satisfies Prisma.CustomerInclude;

export async function createCustomer(
  workshopId: string,
  input: CreateCustomerInput,
  role: Role
) {
  assertCustomerWritePermission(role);

  return prisma.customer.create({
    data: {
      workshopId,
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
    },
    include: customerInclude,
  });
}

export async function getCustomers(
  workshopId: string,
  search?: string
) {
  const where: Prisma.CustomerWhereInput = { workshopId };

  if (search?.trim()) {
    const term = search.trim();

    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { phone: { contains: term, mode: "insensitive" } },
    ];
  }

  return prisma.customer.findMany({
    where,
    include: customerInclude,
    orderBy: { name: "asc" },
  });
}

export async function getCustomerById(
  workshopId: string,
  customerId: string
) {
  return prisma.customer.findFirst({
    where: {
      id: customerId,
      workshopId,
    },
    include: customerInclude,
  });
}

export async function updateCustomer(
  workshopId: string,
  customerId: string,
  input: UpdateCustomerInput,
  role: Role
) {
  assertCustomerWritePermission(role);

  const existing = await prisma.customer.findFirst({
    where: {
      id: customerId,
      workshopId,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new CustomerServiceError("Customer not found", 404);
  }

  return prisma.customer.update({
    where: { id: existing.id },
    data: input,
    include: customerInclude,
  });
}

export async function deleteCustomer(
  workshopId: string,
  customerId: string,
  role: Role
) {
  assertCustomerWritePermission(role);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.customer.findFirst({
      where: {
        id: customerId,
        workshopId,
      },
      select: { id: true },
    });

    if (!existing) {
      throw new CustomerServiceError("Customer not found", 404);
    }

    const serviceRequestCount = await tx.serviceRequest.count({
      where: {
        customerId: existing.id,
        workshopId,
      },
    });
    if (serviceRequestCount > 0) {
      throw new CustomerServiceError(
        "This customer has service request history and cannot be deleted. Keep the customer record for audit history.",
        409
      );
    }

    const workOrderCount = await tx.workOrder.count({
      where: {
        customerId: existing.id,
        workshopId,
      },
    });
    if (workOrderCount > 0) {
      throw new CustomerServiceError(
        "This customer has work order history and cannot be deleted. Keep the customer record for audit history.",
        409
      );
    }

    return tx.customer.delete({
      where: { id: existing.id },
    });
  });
}
