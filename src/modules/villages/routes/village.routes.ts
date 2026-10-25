import { Router } from "express";

import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import { validateVillageCreateRequest } from "../middleware/village-validation.middleware";

import {
  makeCreateVillageController,
  makeGetVillageByIdController,
} from "../controllers/village.controller";

import { makeListVillagesController } from "../controllers/village-list.controller";

type CreateVillageUseCase = (
  input: CreateVillageDto,
) => Promise<VillageResponseDto>;

type GetVillageByIdUseCase = (id: number) => Promise<VillageResponseDto | null>;

type ListVillagesUseCase = (
  query: VillageListQueryDto,
) => Promise<VillageListResponseDto>;

export function createVillageRouter(
  createVillage: CreateVillageUseCase,
  listVillages: ListVillagesUseCase,
  getVillageById: GetVillageByIdUseCase,
): Router {
  const router = Router();

  // GET - Search, filter, sort, and paginate villages
  router.get("/", makeListVillagesController(listVillages));

  // GET - Retrieve one village by ID
  router.get("/:id", makeGetVillageByIdController(getVillageById));

  // POST - Create a new village
  router.post(
    "/",
    validateVillageCreateRequest,
    makeCreateVillageController(createVillage),
  );

  return router;
}
