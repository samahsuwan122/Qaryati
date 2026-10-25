import { Router } from "express";

import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import type { VillageDeleteResult } from "../repositories/village.repository";

import { validateVillageCreateRequest } from "../middleware/village-validation.middleware";

import { validateVillageUpdateRequest } from "../middleware/village-update.middleware";

import {
  makeCreateVillageController,
  makeGetVillageByIdController,
} from "../controllers/village.controller";

import { makeListVillagesController } from "../controllers/village-list.controller";

import { makeUpdateVillageController } from "../controllers/village-update.controller";

import { makeDeleteVillageController } from "../controllers/village-delete.controller";

// CREATE
type CreateVillageUseCase = (
  input: CreateVillageDto,
) => Promise<VillageResponseDto>;

// READ - List villages
type ListVillagesUseCase = (
  query: VillageListQueryDto,
) => Promise<VillageListResponseDto>;

// READ - Get village by ID
type GetVillageByIdUseCase = (id: number) => Promise<VillageResponseDto | null>;

// UPDATE
type UpdateVillageUseCase = (
  id: number,
  input: Partial<CreateVillageDto>,
) => Promise<VillageResponseDto | null>;

// DELETE
type DeleteVillageUseCase = (id: number) => Promise<VillageDeleteResult>;

export function createVillageRouter(
  createVillage: CreateVillageUseCase,
  listVillages: ListVillagesUseCase,
  getVillageById: GetVillageByIdUseCase,
  updateVillage: UpdateVillageUseCase,
  deleteVillage: DeleteVillageUseCase,
): Router {
  const router = Router();

  // GET - List, search, filter, sort, paginate
  router.get("/", makeListVillagesController(listVillages));

  // GET - Retrieve village by ID
  router.get("/:id", makeGetVillageByIdController(getVillageById));

  // POST - Create village
  router.post(
    "/",
    validateVillageCreateRequest,
    makeCreateVillageController(createVillage),
  );

  // PATCH - Update village
  router.patch(
    "/:id",
    validateVillageUpdateRequest,
    makeUpdateVillageController(updateVillage),
  );

  // DELETE - Only enable explicitly for local testing
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_VILLAGE_DELETE_TEST === "true"
  ) {
    router.delete("/:id", makeDeleteVillageController(deleteVillage));
  }

  return router;
}
