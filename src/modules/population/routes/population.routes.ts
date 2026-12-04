import { Router } from "express";
import type { UserRepository } from "../../users-auth/repositories/user.repository";
import { createAuthenticateToken } from "../../users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../../users-auth/middleware/authorize-roles.middleware";

import type {
  CreatePopulationRecordDto,
  UpdatePopulationRecordDto,
  PopulationRecordResponseDto,
} from "../dto/population.dto";

import {
  validatePopulationCreateRequest,
  validatePopulationUpdateRequest,
} from "../middleware/population-validation.middleware";

import {
  makeCreatePopulationRecordController,
  makeGetPopulationHistoryController,
  makeGetPopulationRecordByIdController,
  makeUpdatePopulationRecordController,
} from "../controllers/population.controller";

// CREATE
type CreatePopulationRecordUseCase = (
  input: CreatePopulationRecordDto,
  actorId: number,
) => Promise<PopulationRecordResponseDto>;

// READ - Get population history
type GetPopulationHistoryUseCase = (
  villageId: number,
) => Promise<PopulationRecordResponseDto[]>;

// READ - Get one population record
type GetPopulationRecordByIdUseCase = (
  id: number,
) => Promise<PopulationRecordResponseDto | null>;

// UPDATE
type UpdatePopulationRecordUseCase = (
  id: number,
  input: UpdatePopulationRecordDto,
  actorId: number,
) => Promise<PopulationRecordResponseDto | null>;

export function createPopulationRouter(
  userRepository: UserRepository,
  createPopulationRecord: CreatePopulationRecordUseCase,
  getPopulationHistory: GetPopulationHistoryUseCase,
  getPopulationRecordById: GetPopulationRecordByIdUseCase,
  updatePopulationRecord: UpdatePopulationRecordUseCase,
): Router {
  const router = Router();

  router.use(createAuthenticateToken(userRepository));

// POST - Create a population record
router.post(
  "/",
  authorizeRoles("admin"),
  validatePopulationCreateRequest,
  makeCreatePopulationRecordController(createPopulationRecord),
);

// GET - Get population history for a village
router.get(
  "/village/:villageId/history",
  makeGetPopulationHistoryController(getPopulationHistory),
);

// GET - Get one population record by ID
router.get(
  "/:id",
  makeGetPopulationRecordByIdController(getPopulationRecordById),
);

// PATCH - Update a population record
router.patch(
  "/:id",
  authorizeRoles("admin", "editor"),
  validatePopulationUpdateRequest,
  makeUpdatePopulationRecordController(updatePopulationRecord),
);
return router;
}
