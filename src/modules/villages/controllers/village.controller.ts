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
        res.status(401).json({ status: "error", message: "Authentication is required." });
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
        res.status(400).json({
          message: "Invalid village ID",
        });
        return;
      }

      const id = Number(rawId);

      if (
        !Number.isSafeInteger(id) ||
        id > 2147483647
      ) {
        res.status(400).json({
          message: "Invalid village ID",
        });
        return;
      }

      const village = await getVillageById(id);

      if (village === null) {
        res.status(404).json({
          message: "Village not found",
        });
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
