
import { Role, Prisma } from "@prisma/client";

import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from "../validations/customer.validation";

import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";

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
  role: Role,
  actorId: string
) {
  assertCustomerWritePermission(role);

  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
    data: {
      workshopId,
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
    },
    include: customerInclude,
    });
    await createActivityLog({ workshopId, actorId, action: "CREATED", entityType: "CUSTOMER", entityId: customer.id, summary: `Created customer: ${customer.name}` }, tx);
    return customer;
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
  role: Role,
  actorId: string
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

  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.update({ where: { id: existing.id }, data: input, include: customerInclude });
    await createActivityLog({ workshopId, actorId, action: "UPDATED", entityType: "CUSTOMER", entityId: customer.id, summary: `Updated customer: ${customer.name}` }, tx);
    return customer;
  });
}

export async function deleteCustomer(
  workshopId: string,
  customerId: string,
  role: Role,
  actorId: string
) {
  assertCustomerWritePermission(role);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.customer.findFirst({
      where: {
        id: customerId,
        workshopId,
      },
      select: { id: true, name: true },
    });

    if (!existing) {
      throw new CustomerServiceError("Customer not found", 404);
    }

    await tx.workOrder.updateMany({
      where: {
        customerId: existing.id,
        workshopId,
      },
      data: {
        customerId: null,
      },
    });

    const deleted = await tx.customer.delete({ where: { id: existing.id } });
    await createActivityLog({ workshopId, actorId, action: "DELETED", entityType: "CUSTOMER", entityId: deleted.id, summary: `Deleted customer: ${existing.name}` }, tx);
    return deleted;
  });
}
