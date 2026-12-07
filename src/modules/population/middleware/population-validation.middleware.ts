import type { Request, Response, NextFunction } from "express";

import {
  validateCreatePopulation,
  validateUpdatePopulation,
} from "../validators/population.validator";
import { AppError } from "../../../shared/errors/AppError";

export function validatePopulationCreateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateCreatePopulation(req.body);

  if (!result.valid) {
    next(new AppError(400, "VALIDATION_ERROR", "Invalid population data", result.errors));
    return;
  }

  next();
}

export function validatePopulationUpdateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateUpdatePopulation(req.body);

  if (!result.valid) {
    next(new AppError(400, "VALIDATION_ERROR", "Invalid population data", result.errors));
    return;
  }

  next();
}
