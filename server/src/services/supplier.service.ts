
import { Prisma, Role } from "@prisma/client";

import type {
  CreateSupplierInput,
  UpdateSupplierInput,
} from "../validations/supplier.validation";

import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";

export class SupplierServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "SupplierServiceError";
  }
}

function assertSupplierWritePermission(role: Role) {
  if (role !== Role.OWNER && role !== Role.MANAGER) {
    throw new SupplierServiceError(
      "Only owners and managers can manage suppliers",
      403
    );
  }
}

const supplierInclude = {
  _count: {
    select: {
      inventoryItems: true,
    },
  },
} satisfies Prisma.SupplierInclude;

export async function createSupplier(
  workshopId: string,
  input: CreateSupplierInput,
  role: Role,
  actorId: string
) {
  assertSupplierWritePermission(role);

  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.create({
    data: {
      workshopId,
      name: input.name,
      contactPerson: input.contactPerson ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      address: input.address ?? null,
    },
    include: supplierInclude,
    });
    await createActivityLog({ workshopId, actorId, action: "CREATED", entityType: "SUPPLIER", entityId: supplier.id, summary: `Created supplier: ${supplier.name}` }, tx);
    return supplier;
  });
}

export async function getSuppliers(
  workshopId: string,
  search?: string
) {
  const where: Prisma.SupplierWhereInput = { workshopId };

  if (search?.trim()) {
    const term = search.trim();

    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { contactPerson: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { phone: { contains: term, mode: "insensitive" } },
    ];
  }

  return prisma.supplier.findMany({
    where,
    include: supplierInclude,
    orderBy: { name: "asc" },
  });
}

export async function getSupplierById(
  workshopId: string,
  supplierId: string
) {
  return prisma.supplier.findFirst({
    where: {
      id: supplierId,
      workshopId,
    },
    include: {
      ...supplierInclude,
      inventoryItems: {
        select: {
          id: true,
          name: true,
          sku: true,
          quantity: true,
        },
        orderBy: { name: "asc" },
      },
    },
  });
}

export async function updateSupplier(
  workshopId: string,
  supplierId: string,
  input: UpdateSupplierInput,
  role: Role,
  actorId: string
) {
  assertSupplierWritePermission(role);

  const existing = await prisma.supplier.findFirst({
    where: {
      id: supplierId,
      workshopId,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new SupplierServiceError("Supplier not found", 404);
  }

  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.update({ where: { id: existing.id }, data: input, include: supplierInclude });
    await createActivityLog({ workshopId, actorId, action: "UPDATED", entityType: "SUPPLIER", entityId: supplier.id, summary: `Updated supplier: ${supplier.name}` }, tx);
    return supplier;
  });
}

export async function deleteSupplier(
  workshopId: string,
  supplierId: string,
  role: Role,
  actorId: string
) {
  assertSupplierWritePermission(role);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.supplier.findFirst({
      where: {
        id: supplierId,
        workshopId,
      },
      select: { id: true, name: true },
    });

    if (!existing) {
      throw new SupplierServiceError("Supplier not found", 404);
    }

    await tx.inventoryItem.updateMany({
      where: {
        supplierId: existing.id,
        workshopId,
      },
      data: {
        supplierId: null,
      },
    });

    const deleted = await tx.supplier.delete({ where: { id: existing.id } });
    await createActivityLog({ workshopId, actorId, action: "DELETED", entityType: "SUPPLIER", entityId: deleted.id, summary: `Deleted supplier: ${existing.name}` }, tx);
    return deleted;
  });
}
