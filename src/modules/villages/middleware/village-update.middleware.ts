import type { Request, Response, NextFunction } from "express";

import { validateUpdateVillage } from "../validators/village-update.validator";

// Validate village update requests (PATCH)
export function validateVillageUpdateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateUpdateVillage(req.body);

  // Return validation errors if the data is invalid
  if (!result.valid) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid village update data",
        details: result.errors,
      },
    });

    return;
  }

  // Continue to the controller if data is valid
  next();
}
