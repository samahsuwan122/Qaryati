import { Router } from "express";

import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import type { VillageDeleteResult } from "../repositories/village.repository";
import type { UserRepository } from "../../users-auth/repositories/user.repository";

import { createAuthenticateToken } from "../../users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../../users-auth/middleware/authorize-roles.middleware";

import { normalizeVillageRequest } from "../middleware/village-create-compat.middleware";
import { validateVillageCreateRequest } from "../middleware/village-validation.middleware";
import { validateVillageUpdateRequest } from "../middleware/village-update.middleware";

import {
  makeCreateVillageController,
  makeGetVillageByIdController,
} from "../controllers/village.controller";

import { makeListVillagesController } from "../controllers/village-list.controller";
import { makeUpdateVillageController } from "../controllers/village-update.controller";
import { makeDeleteVillageController } from "../controllers/village-delete.controller";

type CreateVillageUseCase = (
  input: CreateVillageDto,
  actorId: number,
) => Promise<VillageResponseDto>;

type ListVillagesUseCase = (
  query: VillageListQueryDto,
) => Promise<VillageListResponseDto>;

type GetVillageByIdUseCase = (
  id: number,
) => Promise<VillageResponseDto | null>;

type UpdateVillageUseCase = (
  id: number,
  input: Partial<CreateVillageDto>,
  actorId: number,
) => Promise<VillageResponseDto | null>;

type DeleteVillageUseCase = (
  id: number,
  actorId: number,
) => Promise<VillageDeleteResult>;

export function createVillageRouter(
  userRepository: UserRepository,
  createVillage: CreateVillageUseCase,
  listVillages: ListVillagesUseCase,
  getVillageById: GetVillageByIdUseCase,
  updateVillage: UpdateVillageUseCase,
  deleteVillage: DeleteVillageUseCase,
): Router {
  const router = Router();

  // Authentication is required for every village endpoint.
  router.use(createAuthenticateToken(userRepository));

  // All authenticated roles can read village information.
  router.get("/", makeListVillagesController(listVillages));
  router.get("/:id", makeGetVillageByIdController(getVillageById));

  // Only admins can create villages.
  router.post(
    "/",
    authorizeRoles("admin"),
    normalizeVillageRequest,
    validateVillageCreateRequest,
    makeCreateVillageController(createVillage),
  );

  // Admins and editors can update villages.
  router.patch(
    "/:id",
    authorizeRoles("admin", "editor"),
    normalizeVillageRequest,
    validateVillageUpdateRequest,
    makeUpdateVillageController(updateVillage),
  );

  // Deletion is disabled unless explicitly enabled for local testing.
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_VILLAGE_DELETE_TEST === "true"
  ) {
    router.delete(
      "/:id",
      authorizeRoles("admin"),
      makeDeleteVillageController(deleteVillage),
    );
  }

  return router;
}
