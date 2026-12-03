import type { Request, Response, NextFunction } from "express";

import { validateCreateVillage } from "../validators/village.validator";
import { AppError } from "../../../shared/errors/AppError";

export function validateVillageCreateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateCreateVillage(req.body);

  if (!result.valid) {
    next(new AppError(400, "VALIDATION_ERROR", "Invalid village data", result.errors));
    return;
  }

  next();
}
