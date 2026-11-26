import type { WorkshopMembership } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      /** Staff identity. Kept separate from customer identity. */
      staff?: { id: string };
      /** Customer identity. Never populated by staff authentication. */
      customer?: { id: string };
      /** Legacy staff-only identity used by existing staff controllers. */
      user?: { id: string };
      workshop?: import("@prisma/client").Workshop;
      userMembership?: WorkshopMembership;
    }
  }
}

export {};
