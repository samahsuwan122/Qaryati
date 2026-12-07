import { Router } from "express";
import type { UserRepository } from "../../users-auth/repositories/user.repository";
import { createAuthenticateToken } from "../../users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../../users-auth/middleware/authorize-roles.middleware";

import type {
  CreateHistoricalEventDto,
  UpdateHistoricalEventDto,
  HistoricalEventResponseDto,
  CreateHeritageItemDto,
  UpdateHeritageItemDto,
  HeritageItemResponseDto,
} from "../dto/history-heritage.dto";

import {
  validateCreateHistoricalEventRequest,
  validateUpdateHistoricalEventRequest,
  validateCreateHeritageItemRequest,
  validateUpdateHeritageItemRequest,
} from "../middleware/history-heritage-validation.middleware";

import {
  makeCreateHistoricalEventController,
  makeGetHistoricalEventsController,
  makeGetHistoricalEventByIdController,
  makeUpdateHistoricalEventController,
  makeCreateHeritageItemController,
  makeGetHeritageItemsController,
  makeGetHeritageItemByIdController,
  makeUpdateHeritageItemController,
} from "../controllers/history-heritage.controller";

// Historical event use cases
type CreateHistoricalEventUseCase = (
  input: CreateHistoricalEventDto,
) => Promise<HistoricalEventResponseDto>;

type GetHistoricalEventsUseCase = (
  villageId: number,
) => Promise<HistoricalEventResponseDto[]>;

type GetHistoricalEventByIdUseCase = (
  id: number,
) => Promise<HistoricalEventResponseDto | null>;

type UpdateHistoricalEventUseCase = (
  id: number,
  input: UpdateHistoricalEventDto,
) => Promise<HistoricalEventResponseDto | null>;

// Heritage item use cases
type CreateHeritageItemUseCase = (
  input: CreateHeritageItemDto,
) => Promise<HeritageItemResponseDto>;

type GetHeritageItemsUseCase = (
  villageId: number,
) => Promise<HeritageItemResponseDto[]>;

type GetHeritageItemByIdUseCase = (
  id: number,
) => Promise<HeritageItemResponseDto | null>;

type UpdateHeritageItemUseCase = (
  id: number,
  input: UpdateHeritageItemDto,
) => Promise<HeritageItemResponseDto | null>;

export function createHistoryHeritageRouter(
  userRepository: UserRepository,
  createHistoricalEvent: CreateHistoricalEventUseCase,
  getHistoricalEvents: GetHistoricalEventsUseCase,
  getHistoricalEventById: GetHistoricalEventByIdUseCase,
  updateHistoricalEvent: UpdateHistoricalEventUseCase,
  createHeritageItem: CreateHeritageItemUseCase,
  getHeritageItems: GetHeritageItemsUseCase,
  getHeritageItemById: GetHeritageItemByIdUseCase,
  updateHeritageItem: UpdateHeritageItemUseCase,
): Router {
  const router = Router();

  router.use(createAuthenticateToken(userRepository));

  // CREATE - Historical event
  router.post(
  "/historical-events",
  authorizeRoles("admin"),
  validateCreateHistoricalEventRequest,
  makeCreateHistoricalEventController(createHistoricalEvent),
);

  // READ - Historical events for a village
  router.get(
    "/villages/:villageId/historical-events",
    makeGetHistoricalEventsController(getHistoricalEvents),
  );

  // READ - One historical event
  router.get(
    "/historical-events/:id",
    makeGetHistoricalEventByIdController(getHistoricalEventById),
  );

  // UPDATE - Historical event
  router.patch(
  "/historical-events/:id",
  authorizeRoles("admin", "editor"),
  validateUpdateHistoricalEventRequest,
  makeUpdateHistoricalEventController(updateHistoricalEvent),
);

  // CREATE - Heritage item
  router.post(
  "/heritage-items",
  authorizeRoles("admin"),
  validateCreateHeritageItemRequest,
  makeCreateHeritageItemController(createHeritageItem),
);

  // READ - Heritage items for a village
  router.get(
    "/villages/:villageId/heritage-items",
    makeGetHeritageItemsController(getHeritageItems),
  );

  // READ - One heritage item
  router.get(
    "/heritage-items/:id",
    makeGetHeritageItemByIdController(getHeritageItemById),
  );

  // UPDATE - Heritage item
  router.patch(
  "/heritage-items/:id",
  authorizeRoles("admin", "editor"),
  validateUpdateHeritageItemRequest,
  makeUpdateHeritageItemController(updateHeritageItem),
);

  return router;
}
