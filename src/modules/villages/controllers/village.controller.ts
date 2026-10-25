import type { RequestHandler } from "express";

import type { CreateVillageDto, VillageResponseDto } from "../dto/village.dto";

// Contract for creating a village
type CreateVillageUseCase = (
  input: CreateVillageDto,
) => Promise<VillageResponseDto>;

// Contract for getting all villages
type GetAllVillagesUseCase = () => Promise<VillageResponseDto[]>;

// Contract for getting one village by ID
type GetVillageByIdUseCase = (id: number) => Promise<VillageResponseDto | null>;

// POST - Create a new village
export function makeCreateVillageController(
  createVillage: CreateVillageUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const input = req.body as CreateVillageDto;

      const village = await createVillage(input);

      res.status(201).json(village);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get all villages
export function makeGetAllVillagesController(
  getAllVillages: GetAllVillagesUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const villages = await getAllVillages();

      res.status(200).json(villages);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get one village by ID
export function makeGetVillageByIdController(
  getVillageById: GetVillageByIdUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const rawId = req.params.id;

      // Validate the village ID
      if (typeof rawId !== "string" || !/^[0-9]+$/.test(rawId)) {
        res.status(400).json({
          message: "Invalid village ID",
        });
        return;
      }

      const id = Number(rawId);

      if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
        res.status(400).json({
          message: "Invalid village ID",
        });
        return;
      }

      // Find the village
      const village = await getVillageById(id);

      // Village does not exist
      if (village === null) {
        res.status(404).json({
          message: "Village not found",
        });
        return;
      }

      // Village found
      res.status(200).json(village);
    } catch (error) {
      next(error);
    }
  };
}
