import { AppError } from "../../../shared/errors/AppError";
import type { RequestHandler } from "express";

import type {
  CreateVillageDto,
  VillageResponseDto,
} from "../dto/village.dto";

import { authenticatedActorId } from "../../users-auth/middleware/auth.middleware";

type CreateVillageUseCase = (
  input: CreateVillageDto,
  actorId: number,
) => Promise<VillageResponseDto>;

type GetAllVillagesUseCase = (
) => Promise<VillageResponseDto[]>;

type GetVillageByIdUseCase = (
  id: number,
) => Promise<VillageResponseDto | null>;

// POST - Create a new village
export function makeCreateVillageController(
  createVillage: CreateVillageUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const actorId = authenticatedActorId(req);
      if (actorId === null) {
        next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.', undefined));
        return;
      }
      const village = await createVillage(
        req.body as CreateVillageDto,
        actorId,
      );

      res.status(201).json({
        status: "success",
        data: village,
      });
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get all villages
export function makeGetAllVillagesController(
  getAllVillages: GetAllVillagesUseCase,
): RequestHandler {
  return async (_req, res, next) => {
    try {
      const villages = await getAllVillages();

      res.status(200).json({
        status: "success",
        data: villages,
      });
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get a village by ID
export function makeGetVillageByIdController(
  getVillageById: GetVillageByIdUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const rawId = req.params.id;

      if (
        typeof rawId !== "string" ||
        !/^[1-9]\d*$/.test(rawId)
      ) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid village ID', undefined));
        return;
      }

      const id = Number(rawId);

      if (
        !Number.isSafeInteger(id) ||
        id > 2147483647
      ) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid village ID', undefined));
        return;
      }

      const village = await getVillageById(id);

      if (village === null) {
        next(new AppError(404, 'NOT_FOUND', 'Village not found', undefined));
        return;
      }

      res.status(200).json({
        status: "success",
        data: village,
      });
    } catch (error) {
      next(error);
    }
  };
}
