import { AccountType, Role, ServiceRequestStatus } from "@prisma/client";
import { prisma } from "../config/database";
import type { CreateServiceRequestInput, ReviewServiceRequestInput } from "../validations/customer-auth.validation";
import { sendWorkflowEmail } from "./email.service";

export class CustomerPortalError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "CustomerPortalError";
  }
}

export async function discoverWorkshops(search?: string) {
  const term = search?.trim().slice(0, 100);
  return prisma.workshop.findMany({
    where: term ? { name: { contains: term, mode: "insensitive" } } : undefined,
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
    take: 50,
  });
}

export async function createCustomerServiceRequest(
  workshopId: string,
  userId: string,
  input: CreateServiceRequestInput,
) {
  const [workshop, user] = await Promise.all([
    prisma.workshop.findUnique({ where: { id: workshopId }, select: { id: true, name: true } }),
    prisma.user.findFirst({
      where: { id: userId, accountType: AccountType.CUSTOMER },
      select: { id: true, name: true, email: true },
    }),
  ]);
  if (!workshop) throw new CustomerPortalError("Workshop not found.", 404);
  if (!user) throw new CustomerPortalError("Customer account not found.", 404);

  if (input.preferredTechnicianId) {
    const technician = await prisma.workshopMembership.findFirst({
      where: { workshopId, userId: input.preferredTechnicianId, role: Role.TECHNICIAN },
      select: { id: true },
    });
    if (!technician) throw new CustomerPortalError("Selected technician is not available at this workshop.", 400);
  }

  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.upsert({
      where: { workshopId_userId: { workshopId, userId } },
      create: {
        workshopId,
        userId,
        name: user.name,
        email: user.email,
        phone: input.phone ?? null,
        address: input.address ?? null,
      },
      update: {
        name: user.name,
        email: user.email,
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
      },
      select: { id: true },
    });

    return tx.serviceRequest.create({
      data: {
        workshopId,
        customerId: customer.id,
        requestedById: userId,
        preferredTechnicianId: input.preferredTechnicianId ?? null,
        title: input.title,
        description: input.description ?? null,
      },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        createdAt: true,
        workshop: { select: { id: true, name: true } },
        preferredTechnician: { select: { id: true, name: true } },
      },
    });
  });
}

export async function getCustomerServiceRequests(userId: string) {
  return prisma.serviceRequest.findMany({
    where: { requestedById: userId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      workshop: { select: { id: true, name: true } },
      preferredTechnician: { select: { id: true, name: true } },
      workOrder: { select: { id: true, status: true, priority: true, updatedAt: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function cancelCustomerServiceRequest(requestId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.serviceRequest.updateMany({
      where: { id: requestId, requestedById: userId, status: ServiceRequestStatus.PENDING },
      data: { status: ServiceRequestStatus.CANCELLED },
    });
    if (updated.count !== 1) {
      const existing = await tx.serviceRequest.findFirst({
        where: { id: requestId, requestedById: userId },
        select: { id: true },
      });
      if (!existing) throw new CustomerPortalError("Service request not found.", 404);
      throw new CustomerPortalError("Only pending service requests can be cancelled.", 409);
    }
    return tx.serviceRequest.findUniqueOrThrow({
      where: { id: requestId },
      select: { id: true, title: true, status: true, updatedAt: true },
    });
  });
}

export async function getWorkshopServiceRequests(workshopId: string) {
  return prisma.serviceRequest.findMany({
    where: { workshopId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      customer: { select: { id: true, name: true, email: true, phone: true } },
      preferredTechnician: { select: { id: true, name: true } },
      workOrder: { select: { id: true, status: true, assignedToId: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function reviewWorkshopServiceRequest(
  workshopId: string,
  requestId: string,
  input: ReviewServiceRequestInput,
) {
  const request = await prisma.serviceRequest.findFirst({
    where: { id: requestId, workshopId },
    select: {
      id: true, customerId: true, title: true, description: true,
      status: true, preferredTechnicianId: true,
      requestedBy: { select: { name: true, email: true } },
      workshop: { select: { name: true } },
    },
  });
  if (!request) throw new CustomerPortalError("Service request not found.", 404);
  if (request.status !== ServiceRequestStatus.PENDING) {
    throw new CustomerPortalError("This service request has already been reviewed.", 409);
  }

  if (input.decision === "REJECTED") {
    const rejected = await prisma.serviceRequest.updateMany({
      where: { id: requestId, workshopId, status: ServiceRequestStatus.PENDING },
      data: { status: ServiceRequestStatus.REJECTED },
    });
    if (rejected.count !== 1) throw new CustomerPortalError("This service request has already been reviewed.", 409);
    try {
      await sendWorkflowEmail({
        to: request.requestedBy.email,
        subject: `Service request update: ${request.title}`,
        heading: "Your service request was not accepted",
        message: `Hello ${request.requestedBy.name}, ${request.workshop.name} has reviewed your service request and cannot proceed with it at this time. You can submit a new request or contact the workshop directly.`,
        details: [
          { label: "Request", value: request.title },
          { label: "Status", value: "Rejected" },
          { label: "Workshop", value: request.workshop.name },
        ],
      });
    } catch (error) {
      console.error("Customer rejection notification failed:", error);
    }
    return { serviceRequestId: requestId, status: ServiceRequestStatus.REJECTED, workOrder: null };
  }

  const assignedToId = input.assignedTechnicianId === undefined
    ? request.preferredTechnicianId
    : input.assignedTechnicianId;

  if (assignedToId) {
    const membership = await prisma.workshopMembership.findFirst({
      where: { workshopId, userId: assignedToId, role: Role.TECHNICIAN },
      select: { id: true },
    });
    if (!membership) throw new CustomerPortalError("Assigned user is not a technician in this workshop.", 400);
  }

  const result = await prisma.$transaction(async (tx) => {
    const accepted = await tx.serviceRequest.updateMany({
      where: { id: requestId, workshopId, status: ServiceRequestStatus.PENDING },
      data: { status: ServiceRequestStatus.ACCEPTED },
    });
    if (accepted.count !== 1) throw new CustomerPortalError("This service request has already been reviewed.", 409);

    const workOrder = await tx.workOrder.create({
      data: {
        workshopId,
        customerId: request.customerId,
        serviceRequestId: request.id,
        assignedToId,
        title: request.title,
        description: request.description,
      },
      select: { id: true, title: true, status: true, assignedToId: true, createdAt: true },
    });
    return { serviceRequestId: requestId, status: ServiceRequestStatus.ACCEPTED, workOrder };
  });

  try {
    await sendWorkflowEmail({
      to: request.requestedBy.email,
      subject: `Service request accepted: ${request.title}`,
      heading: "Your service request was accepted",
      message: `Hello ${request.requestedBy.name}, ${request.workshop.name} has accepted your service request. A work order has been created and the workshop will update you as work progresses.`,
      details: [
        { label: "Request", value: request.title },
        { label: "Work order", value: result.workOrder.id },
        { label: "Status", value: "Accepted" },
        { label: "Workshop", value: request.workshop.name },
      ],
    });
  } catch (error) {
    console.error("Customer acceptance notification failed:", error);
  }

  return result;
}
