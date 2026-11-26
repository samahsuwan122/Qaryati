import type { RequestHandler } from "express";

import type {
  CreateHistoricalEventDto,
  UpdateHistoricalEventDto,
  HistoricalEventResponseDto,
  CreateHeritageItemDto,
  UpdateHeritageItemDto,
  HeritageItemResponseDto,
} from "../dto/history-heritage.dto";

// Contracts for historical event use cases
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

// Contracts for heritage item use cases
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

// Validate route IDs
function parsePositiveId(rawId: unknown): number | null {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId)) {
    return null;
  }

  const id = Number(rawId);

  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    id > 2147483647
  ) {
    return null;
  }

  return id;
}

// POST - Create a historical event
export function makeCreateHistoricalEventController(
  createHistoricalEvent: CreateHistoricalEventUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const input = req.body as CreateHistoricalEventDto;
      const event = await createHistoricalEvent(input);

      res.status(201).json(event);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get historical events for a village
export function makeGetHistoricalEventsController(
  getHistoricalEvents: GetHistoricalEventsUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const villageId = parsePositiveId(req.params.villageId);

      if (villageId === null) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid village ID",
          },
        });
        return;
      }

      const events = await getHistoricalEvents(villageId);

      res.status(200).json(events);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get one historical event by ID
export function makeGetHistoricalEventByIdController(
  getHistoricalEventById: GetHistoricalEventByIdUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);

      if (id === null) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid historical event ID",
          },
        });
        return;
      }

      const event = await getHistoricalEventById(id);

      if (event === null) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Historical event not found",
          },
        });
        return;
      }

      res.status(200).json(event);
    } catch (error) {
      next(error);
    }
  };
}

// PATCH - Update a historical event
export function makeUpdateHistoricalEventController(
  updateHistoricalEvent: UpdateHistoricalEventUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);

      if (id === null) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid historical event ID",
          },
        });
        return;
      }

      const input = req.body as UpdateHistoricalEventDto;
      const event = await updateHistoricalEvent(id, input);

      if (event === null) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Historical event not found",
          },
        });
        return;
      }

      res.status(200).json(event);
    } catch (error) {
      next(error);
    }
  };
}

// POST - Create a heritage item
export function makeCreateHeritageItemController(
  createHeritageItem: CreateHeritageItemUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const input = req.body as CreateHeritageItemDto;
      const item = await createHeritageItem(input);

      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get heritage items for a village
export function makeGetHeritageItemsController(
  getHeritageItems: GetHeritageItemsUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const villageId = parsePositiveId(req.params.villageId);

      if (villageId === null) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid village ID",
          },
        });
        return;
      }

      const items = await getHeritageItems(villageId);

      res.status(200).json(items);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get one heritage item by ID
export function makeGetHeritageItemByIdController(
  getHeritageItemById: GetHeritageItemByIdUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);

      if (id === null) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid heritage item ID",
          },
        });
        return;
      }

      const item = await getHeritageItemById(id);

      if (item === null) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Heritage item not found",
          },
        });
        return;
      }

      res.status(200).json(item);
    } catch (error) {
      next(error);
    }
  };
}

// PATCH - Update a heritage item
export function makeUpdateHeritageItemController(
  updateHeritageItem: UpdateHeritageItemUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const id = parsePositiveId(req.params.id);

      if (id === null) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid heritage item ID",
          },
        });
        return;
      }

      const input = req.body as UpdateHeritageItemDto;
      const item = await updateHeritageItem(id, input);

      if (item === null) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Heritage item not found",
          },
        });
        return;
      }

      res.status(200).json(item);
    } catch (error) {
      next(error);
    }
  };
}
