import type { Request, Response, NextFunction } from "express";

import { validateUpdateVillage } from "../validators/village-update.validator";
import { AppError } from "../../../shared/errors/AppError";

// Validate village update requests (PATCH)
export function validateVillageUpdateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateUpdateVillage(req.body);

  // Return validation errors if the data is invalid
  if (!result.valid) {
    next(new AppError(400, "VALIDATION_ERROR", "Invalid village update data", result.errors));
    return;
  }

  // Continue to the controller if data is valid
  next();
}
