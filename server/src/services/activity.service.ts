import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../config/database";

export type CreateActivityLogInput = {
  workshopId: string;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Prisma.InputJsonValue;
};

type ActivityLogClient = Prisma.TransactionClient | PrismaClient;

/** Create an activity record. Pass a transaction client to commit it with a business mutation. */
export async function createActivityLog(
  input: CreateActivityLogInput,
  client: ActivityLogClient = prisma
) {
  return client.activityLog.create({
    data: {
      workshopId: input.workshopId,
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
    },
  });
}

export async function getWorkshopActivity(
  workshopId: string,
  page = 1,
  pageSize = 20
) {
  const skip = (page - 1) * pageSize;
  const [items, total] = await prisma.$transaction([
    prisma.activityLog.findMany({
      where: { workshopId },
      include: {
        actor: { select: { id: true, name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize,
    }),
    prisma.activityLog.count({ where: { workshopId } }),
  ]);

  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
