
import { Prisma } from "@prisma/client";
import { createHash, randomBytes } from "crypto";
import type {
  CreateWorkshopInput,
  CreateWorkshopInvitationInput,
} from "../validations/workshop.validation";
import { prisma } from "../config/database";
import { createActivityLog } from "./activity.service";

function generateSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "workshop";
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function hashInvitationCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export async function createWorkshop(
  input: CreateWorkshopInput,
  userId: string
) {
  const baseSlug = generateSlug(input.name);

  for (let attempt = 0; attempt < 100; attempt++) {
    const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
    const slug = `${baseSlug.substring(0, 100 - suffix.length)}${suffix}`;

    try {
      return await prisma.$transaction(async (tx) => {
        const workshop = await tx.workshop.create({
          data: {
            name: input.name,
            slug,
            ownerId: userId,
          },
        });

        const membership = await tx.workshopMembership.create({
          data: {
            userId,
            workshopId: workshop.id,
            role: "OWNER",
          },
          select: {
            id: true,
            role: true,
            createdAt: true,
          },
        });

        await createActivityLog({ workshopId: workshop.id, actorId: userId, action: "CREATED", entityType: "WORKSHOP", entityId: workshop.id, summary: `Created workshop: ${workshop.name}` }, tx);
        return {
          ...workshop,
          membership,
        };
      });
    } catch (error) {
      if (isUniqueConstraintError(error) && attempt < 99) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Unable to generate a unique workshop slug");
}

export async function getWorkshopById(workshopId: string) {
  return prisma.workshop.findUnique({
    where: { id: workshopId },
    select: {
      id: true,
      name: true,
      slug: true,
      ownerId: true,
      members: {
        select: {
          id: true,
          userId: true,
          role: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function getWorkshops(userId: string) {
  return prisma.workshop.findMany({
    where: {
      members: {
        some: {
          userId,
        },
      },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      ownerId: true,
      members: {
        where: {
          userId,
        },
        select: {
          role: true,
        },
      },
      createdAt: true,
      updatedAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function createWorkshopInvitation(
  input: CreateWorkshopInvitationInput,
  workshopId: string,
  createdById: string
) {
  const code = randomBytes(8).toString("hex").toUpperCase();
  const codeHash = hashInvitationCode(code);
  const expiresAt = new Date(
    Date.now() + input.expiresInHours * 60 * 60 * 1000
  );

  const invitation = await prisma.$transaction(async (tx) => {
  const created = await tx.workshopInvitation.create({
    data: {
      workshopId,
      codeHash,
      role: input.role,
      createdById,
      expiresAt,
    },
    select: {
      id: true,
      role: true,
      expiresAt: true,
      createdAt: true,
      workshop: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  await createActivityLog({ workshopId, actorId: createdById, action: "INVITATION_CREATED", entityType: "WORKSHOP_INVITATION", entityId: created.id, summary: `Created workshop invitation for role ${created.role}` }, tx);
  return created;
  });

  // The plaintext code is returned only at creation time.
  return {
    ...invitation,
    code,
  };
}

export async function acceptWorkshopInvitation(
  code: string,
  userId: string,
  requestedRole?: "MANAGER" | "TECHNICIAN" | "STOREKEEPER"
) {
  const codeHash = hashInvitationCode(code);

  const invitation = await prisma.workshopInvitation.findUnique({
    where: { codeHash },
    select: {
      id: true,
      workshopId: true,
      role: true,
      expiresAt: true,
      usedAt: true,
    },
  });

  if (!invitation) {
    throw new Error("INVALID_INVITATION");
  }

  if (invitation.usedAt) {
    throw new Error("INVITATION_ALREADY_USED");
  }

  if (requestedRole && invitation.role !== requestedRole) {
    throw new Error("INVITATION_ROLE_MISMATCH");
  }

  if (invitation.expiresAt <= new Date()) {
    throw new Error("INVITATION_EXPIRED");
  }

  const existingMembership = await prisma.workshopMembership.findUnique({
    where: {
      userId_workshopId: {
        userId,
        workshopId: invitation.workshopId,
      },
    },
  });

  if (existingMembership) {
    throw new Error("ALREADY_WORKSHOP_MEMBER");
  }

  return prisma.$transaction(async (tx) => {
    // Claim the invitation atomically so it cannot be accepted twice.
    const claimed = await tx.workshopInvitation.updateMany({
      where: {
        id: invitation.id,
        usedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: {
        usedAt: new Date(),
        acceptedById: userId,
      },
    });

    if (claimed.count !== 1) {
      throw new Error("INVITATION_UNAVAILABLE");
    }

    const membership = await tx.workshopMembership.create({
      data: {
        userId,
        workshopId: invitation.workshopId,
        role: invitation.role,
      },
      select: {
        id: true,
        userId: true,
        workshopId: true,
        role: true,
        createdAt: true,
        workshop: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });
    await createActivityLog({ workshopId: membership.workshopId, actorId: userId, action: "MEMBER_JOINED", entityType: "WORKSHOP_MEMBERSHIP", entityId: membership.id, summary: `Joined workshop: ${membership.workshop.name}`, metadata: { role: membership.role } }, tx);
    return membership;
  });
}

export async function getWorkshopMemberships(
  workshopId: string,
  userId?: string
) {
  return prisma.workshopMembership.findMany({
    where: {
      workshopId,
      ...(userId ? { userId } : {}),
    },
    select: {
      id: true,
      userId: true,
      role: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });
}
