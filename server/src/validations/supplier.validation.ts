import { z } from "zod";

export const createSupplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  contactPerson: z.string().trim().max(150).nullable().optional(),
  email: z.string().trim().email().max(255).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
});

export const updateSupplierSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    contactPerson: z.string().trim().max(150).nullable().optional(),
    email: z.string().trim().email().max(255).nullable().optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    address: z.string().trim().max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;