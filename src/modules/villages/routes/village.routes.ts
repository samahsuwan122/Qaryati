import { Router } from "express";

import type { CreateVillageDto, VillageResponseDto } from "../dto/village.dto";

import { validateVillageCreateRequest } from "../middleware/village-validation.middleware";

import { makeCreateVillageController } from "../controllers/village.controller";

// Define the expected village creation operation.
type CreateVillageUseCase = (
  input: CreateVillageDto,
) => Promise<VillageResponseDto>;

// Create the village router.
export function createVillageRouter(
  createVillage: CreateVillageUseCase,
): Router {
  const router = Router();

  // POST /api/v1/villages
  router.post(
    "/",
    validateVillageCreateRequest,
    makeCreateVillageController(createVillage),
  );

  return router;
}
