
import { z } from "zod";

const assetDateSchema = z
  .union([
    z.string().trim().min(1).refine(
      (value) => !Number.isNaN(Date.parse(value)),
      { message: "Invalid date" }
    ).transform((value) => new Date(value)),
    z.null(),
  ])
  .optional();

export const createAssetSchema = z.object({
  name: z.string().trim().min(2).max(150),
  serialNumber: z.string().trim().max(150).nullable().optional(),
  category: z.string().trim().max(100).nullable().optional(),
  purchaseDate: assetDateSchema,
  location: z.string().trim().max(255).nullable().optional(),
});

export const updateAssetSchema = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    serialNumber: z.string().trim().max(150).nullable().optional(),
    category: z.string().trim().max(100).nullable().optional(),
    purchaseDate: assetDateSchema,
    location: z.string().trim().max(255).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const updateAssetStatusSchema = z.object({
  status: z.enum(["ACTIVE", "MAINTENANCE", "RETIRED"]),
});

export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type UpdateAssetStatusInput = z.infer<
  typeof updateAssetStatusSchema
>;
