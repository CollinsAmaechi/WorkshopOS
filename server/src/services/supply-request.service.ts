import { Prisma, Role, SupplyRequestStatus, WorkOrderStatus } from "@prisma/client";
import type {
  CreateSupplyRequestInput,
  ReviewSupplyRequestInput,
} from "../validations/supply-request.validation";
import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";
import { getUserEmail, sendWorkflowEmail, sendWorkshopRoleEmail } from "./email.service";

export class SupplyRequestServiceError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = "SupplyRequestServiceError";
  }
}

const supplyRequestInclude = {
  workOrder: { select: { id: true, title: true, status: true } },
  inventoryItem: { select: { id: true, name: true, sku: true, quantity: true } },
  requestedBy: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
  issuedBy: { select: { id: true, name: true } },
  stockMovement: { select: { id: true, type: true, quantity: true, createdAt: true } },
} satisfies Prisma.SupplyRequestInclude;

function requireRole(role: Role, allowed: Role[], message: string) {
  if (!allowed.includes(role)) throw new SupplyRequestServiceError(message, 403);
}

async function findRequest(workshopId: string, requestId: string) {
  const request = await prisma.supplyRequest.findFirst({
    where: { id: requestId, workshopId },
    include: supplyRequestInclude,
  });
  if (!request) throw new SupplyRequestServiceError("Supply request not found", 404);
  return request;
}

export async function createSupplyRequest(
  workshopId: string,
  workOrderId: string,
  userId: string,
  role: Role,
  input: CreateSupplyRequestInput
) {
  requireRole(
    role,
    [Role.TECHNICIAN, Role.OWNER, Role.MANAGER],
    "Only technicians, owners and managers can submit supply requests"
  );
  const workOrder = await prisma.workOrder.findFirst({
    where: {
      id: workOrderId,
      workshopId,
      ...(role === Role.TECHNICIAN ? { assignedToId: userId } : {}),
      status: { in: [WorkOrderStatus.OPEN, WorkOrderStatus.IN_PROGRESS] },
    },
    select: { id: true },
  });
  if (!workOrder) {
    throw new SupplyRequestServiceError("Active work order not found in this workshop", 404);
  }

  if (input.inventoryItemId) {
    const item = await prisma.inventoryItem.findFirst({
      where: { id: input.inventoryItemId, workshopId },
      select: { id: true, name: true },
    });
    if (!item) throw new SupplyRequestServiceError("Inventory item not found in this workshop", 400);
  }

  const created = await prisma.$transaction(async (tx) => {
    const created = await tx.supplyRequest.create({
    data: {
      workshopId,
      workOrderId,
      requestedById: userId,
      itemName: input.itemName,
      inventoryItemId: input.inventoryItemId ?? null,
      quantityRequested: input.quantityRequested,
      reason: input.reason ?? null,
    },
    include: supplyRequestInclude,
    });
    await createActivityLog({ workshopId, actorId: userId, action: "CREATED", entityType: "SUPPLY_REQUEST", entityId: created.id, summary: `Submitted supply request for ${created.itemName}` }, tx);
    return created;
  });

  await sendWorkshopRoleEmail(workshopId, [Role.STOREKEEPER], {
    subject: `Supply request needs attention: ${created.itemName}`,
    heading: "A technician needs equipment",
    message: `${created.requestedBy.name} submitted a supply request for a work order. Please review the request in WorkshopOS.`,
    details: [
      { label: "Item", value: created.itemName },
      { label: "Quantity", value: String(created.quantityRequested) },
      { label: "Work order", value: created.workOrder.title },
      { label: "Status", value: "Pending" },
    ],
  });
  return created;
}

export async function getSupplyRequests(
  workshopId: string,
  role: Role,
  userId: string,
  status?: SupplyRequestStatus
) {
  return prisma.supplyRequest.findMany({
    where: {
      workshopId,
      ...(status ? { status } : {}),
      ...(role === Role.TECHNICIAN ? { requestedById: userId } : {}),
    },
    include: supplyRequestInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function getSupplyRequestById(
  workshopId: string,
  requestId: string,
  role: Role,
  userId: string
) {
  const request = await findRequest(workshopId, requestId);
  if (role === Role.TECHNICIAN && request.requestedById !== userId) {
    throw new SupplyRequestServiceError("Supply request not found", 404);
  }
  return request;
}

export async function reviewSupplyRequest(
  workshopId: string,
  requestId: string,
  userId: string,
  role: Role,
  input: ReviewSupplyRequestInput
) {
  requireRole(role, [Role.OWNER, Role.MANAGER], "Only owners and managers can review supply requests");

  const reviewed = await prisma.$transaction(async (tx) => {
    const request = await tx.supplyRequest.findFirst({
      where: { id: requestId, workshopId },
      select: {
        id: true,
        status: true,
        quantityRequested: true,
        inventoryItemId: true,
        requestedById: true,
        itemName: true,
      },
    });
    if (!request) throw new SupplyRequestServiceError("Supply request not found", 404);
    if (request.status !== SupplyRequestStatus.PENDING) {
      throw new SupplyRequestServiceError("Only pending supply requests can be reviewed", 409);
    }

    let inventoryItemId = request.inventoryItemId;
    let quantityApproved: number | null = null;

    if (input.decision === "APPROVED") {
      quantityApproved = input.quantityApproved!;
      if (quantityApproved > request.quantityRequested) {
        throw new SupplyRequestServiceError("Approved quantity cannot exceed requested quantity", 400);
      }
      inventoryItemId = input.inventoryItemId ?? inventoryItemId;
      if (!inventoryItemId) {
        throw new SupplyRequestServiceError("Select an inventory item before approving this request", 400);
      }
      const item = await tx.inventoryItem.findFirst({
        where: { id: inventoryItemId, workshopId },
        select: { id: true },
      });
      if (!item) throw new SupplyRequestServiceError("Inventory item not found in this workshop", 400);
    }

    const updated = await tx.supplyRequest.updateMany({
      where: { id: requestId, workshopId, status: SupplyRequestStatus.PENDING },
      data: {
        status: input.decision,
        quantityApproved,
        inventoryItemId,
        reviewedById: userId,
      },
    });
    if (updated.count !== 1) {
      throw new SupplyRequestServiceError("Supply request was already reviewed", 409);
    }

    const reviewed = await tx.supplyRequest.findFirst({ where: { id: requestId, workshopId }, include: supplyRequestInclude });
    if (!reviewed) throw new SupplyRequestServiceError("Supply request not found after review", 404);
    await createActivityLog({ workshopId, actorId: userId, action: input.decision, entityType: "SUPPLY_REQUEST", entityId: requestId, summary: `${input.decision === "APPROVED" ? "Approved" : "Rejected"} supply request`, metadata: { quantityApproved, inventoryItemId } }, tx);
    return { request: reviewed, requestedById: request.requestedById, itemName: request.itemName };
  });

  const technicianEmail = await getUserEmail(reviewed.requestedById);
  if (technicianEmail) {
    await sendWorkflowEmail({
      to: technicianEmail,
      subject: `Supply request ${input.decision.toLowerCase()}: ${reviewed.itemName}`,
      heading: input.decision === "APPROVED" ? "Your supply request was approved" : "Your supply request was rejected",
      message: input.decision === "APPROVED"
        ? "Your requested equipment has been approved. The storekeeper will notify you when it has been issued."
        : "Your supply request was not approved. Contact the workshop manager if you need clarification.",
      details: [
        { label: "Item", value: reviewed.itemName },
        { label: "Decision", value: input.decision },
        ...(reviewed.request?.quantityApproved ? [{ label: "Approved quantity", value: String(reviewed.request.quantityApproved) }] : []),
      ],
    });
  }

  if (input.decision === "APPROVED") {
    await sendWorkshopRoleEmail(workshopId, [Role.STOREKEEPER], {
      subject: `Approved supply request ready to issue: ${reviewed.itemName}`,
      heading: "A supply request was approved",
      message: "The manager approved this equipment request. Please issue the approved quantity to the technician in WorkshopOS.",
      details: [
        { label: "Item", value: reviewed.itemName },
        { label: "Approved quantity", value: String(reviewed.request.quantityApproved ?? 0) },
        { label: "Status", value: "Approved — awaiting issue" },
      ],
    });
  }
  return reviewed.request;
}

export async function issueSupplyRequest(
  workshopId: string,
  requestId: string,
  userId: string,
  role: Role
) {
  requireRole(
    role,
    [Role.OWNER, Role.MANAGER, Role.STOREKEEPER],
    "Only storekeepers, owners and managers can issue supplies"
  );

  const issued = await prisma.$transaction(async (tx) => {
    const request = await tx.supplyRequest.findFirst({
      where: { id: requestId, workshopId },
      select: {
        id: true,
        status: true,
        inventoryItemId: true,
        quantityApproved: true,
        quantityIssued: true,
        requestedById: true,
        itemName: true,
      },
    });
    if (!request) throw new SupplyRequestServiceError("Supply request not found", 404);
    if (request.status !== SupplyRequestStatus.APPROVED || request.quantityIssued > 0) {
      throw new SupplyRequestServiceError("Only approved, unissued supply requests can be issued", 409);
    }
    if (!request.inventoryItemId || !request.quantityApproved) {
      throw new SupplyRequestServiceError("Approved request has no inventory item or quantity", 409);
    }

    const stockUpdate = await tx.inventoryItem.updateMany({
      where: {
        id: request.inventoryItemId,
        workshopId,
        quantity: { gte: request.quantityApproved },
      },
      data: { quantity: { decrement: request.quantityApproved } },
    });
    if (stockUpdate.count !== 1) {
      const item = await tx.inventoryItem.findFirst({
        where: { id: request.inventoryItemId, workshopId },
        select: { id: true },
      });
      if (!item) throw new SupplyRequestServiceError("Inventory item not found in this workshop", 409);
      throw new SupplyRequestServiceError("Insufficient stock to issue the approved quantity", 409);
    }

    const claimed = await tx.supplyRequest.updateMany({
      where: {
        id: requestId,
        workshopId,
        status: SupplyRequestStatus.APPROVED,
        quantityIssued: 0,
      },
      data: {
        status: SupplyRequestStatus.ISSUED,
        quantityIssued: request.quantityApproved,
        issuedById: userId,
      },
    });
    if (claimed.count !== 1) {
      throw new SupplyRequestServiceError("Supply request has already been issued", 409);
    }

    const movement = await tx.stockMovement.create({
      data: {
        workshopId,
        inventoryItemId: request.inventoryItemId,
        type: "OUT",
        quantity: request.quantityApproved,
        reason: `Supply request ${requestId} issued against work order`,
        createdById: userId,
        supplyRequestId: requestId,
      },
    });

    const issued = await tx.supplyRequest.findFirst({ where: { id: requestId, workshopId }, include: supplyRequestInclude });
    if (!issued) throw new SupplyRequestServiceError("Supply request not found after issuing", 404);
    await createActivityLog({ workshopId, actorId: userId, action: "ISSUED", entityType: "SUPPLY_REQUEST", entityId: requestId, summary: `Issued ${request.quantityApproved} units for supply request`, metadata: { inventoryItemId: request.inventoryItemId, quantityIssued: request.quantityApproved, stockMovementId: movement.id } }, tx);
    await createActivityLog({ workshopId, actorId: userId, action: "STOCK_MOVEMENT", entityType: "STOCK_MOVEMENT", entityId: movement.id, summary: `OUT stock movement for supply request ${requestId}: ${request.quantityApproved}`, metadata: { inventoryItemId: request.inventoryItemId, movementType: "OUT", quantity: request.quantityApproved, supplyRequestId: requestId } }, tx);
    return { request: issued, requestedById: request.requestedById, itemName: request.itemName, quantityIssued: request.quantityApproved };
  });

  const technicianEmail = await getUserEmail(issued.requestedById);
  if (technicianEmail) {
    await sendWorkflowEmail({
      to: technicianEmail,
      subject: `Equipment issued: ${issued.itemName}`,
      heading: "Your equipment has been issued",
      message: "The storekeeper has issued the approved equipment for your work order. You can continue the job.",
      details: [
        { label: "Item", value: issued.itemName },
        { label: "Quantity issued", value: String(issued.quantityIssued) },
        { label: "Status", value: "Issued" },
      ],
    });
  }
  return issued.request;
}
