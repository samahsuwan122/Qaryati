import type { RequestHandler } from "express";

import type {
  CreatePopulationRecordDto,
  UpdatePopulationRecordDto,
  PopulationRecordResponseDto,
} from "../dto/population.dto";

// Contract for creating a population record
type CreatePopulationRecordUseCase = (
  input: CreatePopulationRecordDto,
) => Promise<PopulationRecordResponseDto>;

// Contract for getting population history
type GetPopulationHistoryUseCase = (
  villageId: number,
) => Promise<PopulationRecordResponseDto[]>;

// Contract for getting one population record by ID
type GetPopulationRecordByIdUseCase = (
  id: number,
) => Promise<PopulationRecordResponseDto | null>;

// Contract for updating a population record
type UpdatePopulationRecordUseCase = (
  id: number,
  input: UpdatePopulationRecordDto,
) => Promise<PopulationRecordResponseDto | null>;

// POST - Create a new population record
export function makeCreatePopulationRecordController(
  createPopulationRecord: CreatePopulationRecordUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const input = req.body as CreatePopulationRecordDto;

      const record = await createPopulationRecord(input);

      res.status(201).json(record);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get population history for a village
export function makeGetPopulationHistoryController(
  getPopulationHistory: GetPopulationHistoryUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const rawVillageId = req.params.villageId;

      if (typeof rawVillageId !== "string" || !/^\d+$/.test(rawVillageId)) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid village ID",
          },
        });
        return;
      }

      const villageId = Number(rawVillageId);

      if (
        !Number.isSafeInteger(villageId) ||
        villageId <= 0 ||
        villageId > 2147483647
      ) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid village ID",
          },
        });
        return;
      }

      const records = await getPopulationHistory(villageId);

      res.status(200).json(records);
    } catch (error) {
      next(error);
    }
  };
}

// GET - Get one population record by ID
export function makeGetPopulationRecordByIdController(
  getPopulationRecordById: GetPopulationRecordByIdUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const rawId = req.params.id;

      if (typeof rawId !== "string" || !/^\d+$/.test(rawId)) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid population record ID",
          },
        });
        return;
      }

      const id = Number(rawId);

      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 2147483647
      ) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid population record ID",
          },
        });
        return;
      }

      const record = await getPopulationRecordById(id);

      if (record === null) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Population record not found",
          },
        });
        return;
      }

      res.status(200).json(record);
    } catch (error) {
      next(error);
    }
  };
}

// PATCH - Update a population record
export function makeUpdatePopulationRecordController(
  updatePopulationRecord: UpdatePopulationRecordUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const rawId = req.params.id;

      if (typeof rawId !== "string" || !/^\d+$/.test(rawId)) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid population record ID",
          },
        });
        return;
      }

      const id = Number(rawId);

      if (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        id > 2147483647
      ) {
        res.status(400).json({
          error: {
            code: "INVALID_ID",
            message: "Invalid population record ID",
          },
        });
        return;
      }

      const input = req.body as UpdatePopulationRecordDto;

      const record = await updatePopulationRecord(id, input);

      if (record === null) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Population record not found",
          },
        });
        return;
      }

      res.status(200).json(record);
    } catch (error) {
      next(error);
    }
  };
}