
import { z } from "zod";

export const createWorkOrderTaskSchema = z.object({
  title: z.string().trim().min(3).max(150),

  description: z
    .string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

  assignedToId: z
    .string()
    .uuid()
    .nullable()
    .optional(),

  dueDate: z.coerce.date().nullable().optional(),
});

export const updateWorkOrderTaskSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),

  description: z
    .string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

  assignedToId: z
    .string()
    .uuid()
    .nullable()
    .optional(),

  dueDate: z.coerce.date().nullable().optional(),
});

export const updateWorkOrderTaskStatusSchema = z.object({
  status: z.enum([
    "OPEN",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ]),
});

export type CreateWorkOrderTaskInput = z.infer<
  typeof createWorkOrderTaskSchema
>;

export type UpdateWorkOrderTaskInput = z.infer<
  typeof updateWorkOrderTaskSchema
>;
