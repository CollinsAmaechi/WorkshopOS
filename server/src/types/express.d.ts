import type { WorkshopMembership } from "@prisma/client";
declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
      customer?: { id: string };
      workshop?: import("@prisma/client").Workshop;
      userMembership?: WorkshopMembership;
    }
  }
}

export {};