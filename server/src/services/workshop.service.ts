
import { Prisma } from "@prisma/client";
import type {
  CreateWorkshopInput,
  CreateWorkshopMembershipInput,
} from "../validations/workshop.validation";
import { prisma } from "../config/database";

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

export async function createWorkshop(
  input: CreateWorkshopInput,
  userId: string
) {
  const baseSlug = generateSlug(input.name);

  // Retry with a numeric suffix if the slug already exists.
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

export async function createWorkshopMembership(
  input: CreateWorkshopMembershipInput,
  workshopId: string
) {
  return prisma.workshopMembership.create({
    data: {
      userId: input.userId,
      workshopId,
      role: input.role,
    },
    select: {
      id: true,
      userId: true,
      workshopId: true,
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
