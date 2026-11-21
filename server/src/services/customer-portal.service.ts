import { AccountType, Role, ServiceRequestStatus } from "@prisma/client";
import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";
import type {
  CreateServiceRequestInput,
  ReviewServiceRequestInput,
} from "../validations/service-request.validation";
import type { CustomerWorkshopProfileInput } from "../validations/customer-profile.validation";

export class CustomerPortalError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "CustomerPortalError";
  }
}

export async function discoverWorkshops(search?: string) {
  const normalizedSearch = search?.trim();

  return prisma.workshop.findMany({
    where: normalizedSearch
      ? { name: { contains: normalizedSearch, mode: "insensitive" } }
      : undefined,
    select: {
      id: true,
      name: true,
      slug: true,
      createdAt: true,
    },
    orderBy: { name: "asc" },
    take: 50,
  });
}

export async function getPublicWorkshopTechnicians(workshopId: string) {
  const workshop = await prisma.workshop.findUnique({
    where: { id: workshopId },
    select: { id: true },
  });

  if (!workshop) {
    throw new CustomerPortalError("Workshop not found", 404);
  }

  return prisma.workshopMembership.findMany({
    where: {
      workshopId,
      role: Role.TECHNICIAN,
    },
    select: {
      user: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: { user: { name: "asc" } },
  }).then((memberships) => memberships.map(({ user }) => user));
}

export async function createCustomerServiceRequest(
  workshopId: string,
  userId: string,
  input: CreateServiceRequestInput
) {
  const [workshop, user] = await Promise.all([
    prisma.workshop.findUnique({
      where: { id: workshopId },
      select: { id: true, name: true },
    }),
    prisma.user.findFirst({
      where: { id: userId, accountType: AccountType.CUSTOMER },
      select: { id: true, name: true, email: true },
    }),
  ]);

  if (!workshop) {
    throw new CustomerPortalError("Workshop not found", 404);
  }

  if (!user) {
    throw new CustomerPortalError("Customer account not found", 404);
  }

  if (input.preferredTechnicianId) {
    const technician = await prisma.workshopMembership.findFirst({
      where: {
        workshopId,
        userId: input.preferredTechnicianId,
        role: Role.TECHNICIAN,
      },
      select: { id: true },
    });

    if (!technician) {
      throw new CustomerPortalError(
        "Selected technician is not available at this workshop",
        400
      );
    }
  }

  return prisma.$transaction(async (tx) => {
  const customer = await tx.customer.upsert({
    where: {
      workshopId_userId: { workshopId, userId },
    },
    create: {
      workshopId,
      userId,
      name: user.name,
      email: user.email,
      phone: input.phone,
      address: input.address,
    },
    update: {
      name: user.name,
      email: user.email,
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
    },
    select: { id: true },
  });

  const serviceRequest = await tx.serviceRequest.create({
    data: {
      workshopId,
      customerId: customer.id,
      requestedById: userId,
      preferredTechnicianId: input.preferredTechnicianId ?? null,
      title: input.title,
      description: input.description,
    },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      workshop: {
        select: { id: true, name: true },
      },
      preferredTechnician: {
        select: { id: true, name: true },
      },
    },
  });
  await createActivityLog({ workshopId, actorId: userId, action: "CREATED", entityType: "SERVICE_REQUEST", entityId: serviceRequest.id, summary: `Submitted service request: ${serviceRequest.title}` }, tx);
  return serviceRequest;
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
      workshop: {
        select: { id: true, name: true, slug: true },
      },
      preferredTechnician: {
        select: { id: true, name: true },
      },
      workOrder: {
        select: {
          id: true,
          status: true,
          priority: true,
          updatedAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function cancelCustomerServiceRequest(
  requestId: string,
  userId: string
) {
  return prisma.$transaction(async (tx) => {
  const result = await tx.serviceRequest.updateMany({
    where: {
      id: requestId,
      requestedById: userId,
      status: ServiceRequestStatus.PENDING,
    },
    data: { status: ServiceRequestStatus.CANCELLED },
  });

  if (result.count !== 1) {
    const existing = await tx.serviceRequest.findFirst({
      where: { id: requestId, requestedById: userId },
      select: { status: true },
    });

    if (!existing) {
      throw new CustomerPortalError("Service request not found", 404);
    }

    throw new CustomerPortalError(
      "Only pending service requests can be cancelled",
      409
    );
  }

  const request = await tx.serviceRequest.findUnique({ where: { id: requestId }, select: { id: true, title: true, status: true, updatedAt: true, workshopId: true } });
  if (!request) throw new CustomerPortalError("Service request not found", 404);
  await createActivityLog({ workshopId: request.workshopId, actorId: userId, action: "CANCELLED", entityType: "SERVICE_REQUEST", entityId: request.id, summary: `Cancelled service request: ${request.title}` }, tx);
  return { id: request.id, title: request.title, status: request.status, updatedAt: request.updatedAt };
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
      customer: {
        select: { id: true, name: true, email: true, phone: true },
      },
      preferredTechnician: {
        select: { id: true, name: true },
      },
      workOrder: {
        select: { id: true, status: true, assignedToId: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getWorkshopServiceRequestById(
  workshopId: string,
  requestId: string
) {
  const request = await prisma.serviceRequest.findFirst({
    where: { id: requestId, workshopId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      customer: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          address: true,
        },
      },
      preferredTechnician: {
        select: { id: true, name: true },
      },
      workOrder: {
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          assignedToId: true,
          assignedTo: { select: { id: true, name: true } },
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!request) {
    throw new CustomerPortalError("Service request not found", 404);
  }

  return request;
}

export async function reviewWorkshopServiceRequest(
  workshopId: string,
  requestId: string,
  input: ReviewServiceRequestInput,
  actorId: string
) {
  const request = await prisma.serviceRequest.findFirst({
    where: { id: requestId, workshopId },
    select: {
      id: true,
      customerId: true,
      title: true,
      description: true,
      status: true,
      preferredTechnicianId: true,
    },
  });

  if (!request) {
    throw new CustomerPortalError("Service request not found", 404);
  }

  if (request.status !== ServiceRequestStatus.PENDING) {
    throw new CustomerPortalError(
      "This service request has already been reviewed",
      409
    );
  }

  if (input.decision === "REJECTED") {
    return prisma.$transaction(async (tx) => {
    const rejected = await tx.serviceRequest.updateMany({
      where: {
        id: requestId,
        workshopId,
        status: ServiceRequestStatus.PENDING,
      },
      data: { status: ServiceRequestStatus.REJECTED },
    });

    if (rejected.count !== 1) {
      throw new CustomerPortalError(
        "This service request has already been reviewed",
        409
      );
    }

    const rejectedRequest = await tx.serviceRequest.findUnique({ where: { id: requestId }, select: { id: true, title: true, status: true, updatedAt: true } });
    await createActivityLog({ workshopId, actorId, action: "REJECTED", entityType: "SERVICE_REQUEST", entityId: requestId, summary: `Rejected service request: ${request.title}` }, tx);
    return rejectedRequest;
    });
  }

  const assignedTechnicianId =
    input.assignedTechnicianId === undefined
      ? request.preferredTechnicianId
      : input.assignedTechnicianId;

  if (assignedTechnicianId) {
    const technician = await prisma.workshopMembership.findFirst({
      where: {
        workshopId,
        userId: assignedTechnicianId,
        role: Role.TECHNICIAN,
      },
      select: { id: true },
    });

    if (!technician) {
      throw new CustomerPortalError(
        "Assigned user is not a technician in this workshop",
        400
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const accepted = await tx.serviceRequest.updateMany({
      where: {
        id: requestId,
        workshopId,
        status: ServiceRequestStatus.PENDING,
      },
      data: { status: ServiceRequestStatus.ACCEPTED },
    });

    if (accepted.count !== 1) {
      throw new CustomerPortalError(
        "This service request has already been reviewed",
        409
      );
    }

    const workOrder = await tx.workOrder.create({
      data: {
        workshopId,
        customerId: request.customerId,
        serviceRequestId: request.id,
        assignedToId: assignedTechnicianId,
        title: request.title,
        description: request.description,
      },
      select: {
        id: true,
        title: true,
        status: true,
        assignedToId: true,
        createdAt: true,
      },
    });

    await createActivityLog({ workshopId, actorId, action: "ACCEPTED", entityType: "SERVICE_REQUEST", entityId: request.id, summary: `Accepted service request: ${request.title}`, metadata: { workOrderId: workOrder.id, assignedTechnicianId } }, tx);
    await createActivityLog({ workshopId, actorId, action: "CREATED", entityType: "WORK_ORDER", entityId: workOrder.id, summary: `Created work order from service request: ${workOrder.title}`, metadata: { serviceRequestId: request.id } }, tx);
    return {
      serviceRequestId: request.id,
      status: ServiceRequestStatus.ACCEPTED,
      workOrder,
    };
  });
}


const customerProfileSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  address: true,
  createdAt: true,
  updatedAt: true,
  workshop: {
    select: { id: true, name: true, slug: true },
  },
} as const;

export async function getCustomerAccountProfile(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, accountType: AccountType.CUSTOMER },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      customerProfiles: {
        select: customerProfileSelect,
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!user) {
    throw new CustomerPortalError("Customer account not found", 404);
  }

  return user;
}

export async function getCustomerWorkshopProfile(
  workshopId: string,
  userId: string
) {
  const profile = await prisma.customer.findUnique({
    where: { workshopId_userId: { workshopId, userId } },
    select: customerProfileSelect,
  });

  if (!profile) {
    throw new CustomerPortalError("Customer profile not found for this workshop", 404);
  }

  return profile;
}

export async function upsertCustomerWorkshopProfile(
  workshopId: string,
  userId: string,
  input: CustomerWorkshopProfileInput
) {
  const [workshop, user] = await Promise.all([
    prisma.workshop.findUnique({
      where: { id: workshopId },
      select: { id: true },
    }),
    prisma.user.findFirst({
      where: { id: userId, accountType: AccountType.CUSTOMER },
      select: { id: true, email: true },
    }),
  ]);

  if (!workshop) {
    throw new CustomerPortalError("Workshop not found", 404);
  }

  if (!user) {
    throw new CustomerPortalError("Customer account not found", 404);
  }

  return prisma.$transaction(async (tx) => {
  const existing = await tx.customer.findUnique({ where: { workshopId_userId: { workshopId, userId } }, select: { id: true } });
  const profile = await tx.customer.upsert({
    where: { workshopId_userId: { workshopId, userId } },
    create: {
      workshopId,
      userId,
      name: input.name,
      email: user.email,
      phone: input.phone ?? null,
      address: input.address ?? null,
    },
    update: {
      name: input.name,
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
    },
    select: customerProfileSelect,
  });
  await createActivityLog({ workshopId, actorId: userId, action: existing ? "UPDATED" : "CREATED", entityType: "CUSTOMER", entityId: profile.id, summary: `${existing ? "Updated" : "Created"} customer profile: ${profile.name}` }, tx);
  return profile;
  });
}
