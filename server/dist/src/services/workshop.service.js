"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createWorkshop = createWorkshop;
exports.getWorkshopById = getWorkshopById;
exports.getWorkshops = getWorkshops;
exports.createWorkshopMembership = createWorkshopMembership;
exports.getWorkshopMemberships = getWorkshopMemberships;
const client_1 = require("@prisma/client");
const database_1 = require("../config/database");
function generateSlug(name) {
    const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "workshop";
}
function isUniqueConstraintError(error) {
    return (error instanceof client_1.Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002");
}
async function createWorkshop(input, userId) {
    const baseSlug = generateSlug(input.name);
    // Retry with a numeric suffix if the slug already exists.
    for (let attempt = 0; attempt < 100; attempt++) {
        const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
        const slug = `${baseSlug.substring(0, 100 - suffix.length)}${suffix}`;
        try {
            return await database_1.prisma.$transaction(async (tx) => {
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
        }
        catch (error) {
            if (isUniqueConstraintError(error) && attempt < 99) {
                continue;
            }
            throw error;
        }
    }
    throw new Error("Unable to generate a unique workshop slug");
}
async function getWorkshopById(workshopId) {
    return database_1.prisma.workshop.findUnique({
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
async function getWorkshops(userId) {
    return database_1.prisma.workshop.findMany({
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
async function createWorkshopMembership(input, workshopId) {
    return database_1.prisma.workshopMembership.create({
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
async function getWorkshopMemberships(workshopId, userId) {
    return database_1.prisma.workshopMembership.findMany({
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
//# sourceMappingURL=workshop.service.js.map