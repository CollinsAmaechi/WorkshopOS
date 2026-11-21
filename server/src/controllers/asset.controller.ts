
import { Request, Response } from "express";
import { ZodError } from "zod";
import { AssetStatus } from "@prisma/client";

import {
  createAssetSchema,
  updateAssetSchema,
  updateAssetStatusSchema,
} from "../validations/asset.validation";

import {
  AssetServiceError,
  createAsset as createAssetService,
  getAssets as getAssetsService,
  getAssetById as getAssetByIdService,
  updateAsset as updateAssetService,
  updateAssetStatus as updateAssetStatusService,
} from "../services/asset.service";

function handleError(res: Response, error: unknown) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof AssetServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Asset controller error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createAsset(req: Request, res: Response) {
  try {
    const input = createAssetSchema.parse(req.body);

    const asset = await createAssetService(
      req.workshop!.id,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Asset created successfully",
      data: asset,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getAssets(req: Request, res: Response) {
  try {
    const search =
      typeof req.query.search === "string"
        ? req.query.search
        : undefined;

    const category =
      typeof req.query.category === "string"
        ? req.query.category
        : undefined;

    let status: AssetStatus | undefined;

    if (typeof req.query.status === "string") {
      if (
        !Object.values(AssetStatus).includes(
          req.query.status as AssetStatus
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid asset status",
        });
      }

      status = req.query.status as AssetStatus;
    }

    const assets = await getAssetsService(
      req.workshop!.id,
      { search, category, status }
    );

    return res.status(200).json({
      success: true,
      data: assets,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getAssetById(req: Request, res: Response) {
  try {
    const asset = await getAssetByIdService(
      req.workshop!.id,
      req.params.assetId
    );

    if (!asset) {
      return res.status(404).json({
        success: false,
        message: "Asset not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: asset,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateAsset(req: Request, res: Response) {
  try {
    const input = updateAssetSchema.parse(req.body);

    const asset = await updateAssetService(
      req.workshop!.id,
      req.params.assetId,
      input,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Asset updated successfully",
      data: asset,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateAssetStatus(
  req: Request,
  res: Response
) {
  try {
    const input = updateAssetStatusSchema.parse(req.body);

    const asset = await updateAssetStatusService(
      req.workshop!.id,
      req.params.assetId,
      input.status,
      req.userMembership!.role,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Asset status updated successfully",
      data: asset,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
