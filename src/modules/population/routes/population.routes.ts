import { Router } from "express";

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
) => Promise<PopulationRecordResponseDto | null>;

export function createPopulationRouter(
  createPopulationRecord: CreatePopulationRecordUseCase,
  getPopulationHistory: GetPopulationHistoryUseCase,
  getPopulationRecordById: GetPopulationRecordByIdUseCase,
  updatePopulationRecord: UpdatePopulationRecordUseCase,
): Router {
  const router = Router();

// POST - Create a population record
router.post(
  "/",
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
  validatePopulationUpdateRequest,
  makeUpdatePopulationRecordController(updatePopulationRecord),
);
return router;
}
