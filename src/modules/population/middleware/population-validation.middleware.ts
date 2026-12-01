import type { Request, Response, NextFunction } from "express";

import {
  validateCreatePopulation,
  validateUpdatePopulation,
} from "../validators/population.validator";

export function validatePopulationCreateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateCreatePopulation(req.body);

  if (!result.valid) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid population data",
        details: result.errors,
      },
    });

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
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid population data",
        details: result.errors,
      },
    });

    return;
  }

  next();
}