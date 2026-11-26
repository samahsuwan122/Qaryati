import type { Request, Response, NextFunction } from "express";

import {
  HistoryHeritageValidationResult,
  validateCreateHistoricalEvent,
  validateUpdateHistoricalEvent,
  validateCreateHeritageItem,
  validateUpdateHeritageItem,
} from "../validators/history-heritage.validator";

type Validator = (
  input: unknown,
) => HistoryHeritageValidationResult;

function createValidationMiddleware(validator: Validator) {
  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    const result = validator(req.body);

    if (!result.valid) {
      res.status(400).json({
        status: "error",
        message: "Validation failed",
        errors: result.errors,
      });
      return;
    }

    next();
  };
}

export const validateCreateHistoricalEventRequest =
  createValidationMiddleware(validateCreateHistoricalEvent);

export const validateUpdateHistoricalEventRequest =
  createValidationMiddleware(validateUpdateHistoricalEvent);

export const validateCreateHeritageItemRequest =
  createValidationMiddleware(validateCreateHeritageItem);

export const validateUpdateHeritageItemRequest =
  createValidationMiddleware(validateUpdateHeritageItem);