import type { Request, Response, NextFunction } from "express";

import { validateCreateVillage } from "../validators/village.validator";

export function validateVillageCreateRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const result = validateCreateVillage(req.body);

  if (!result.valid) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid village data",
        details: result.errors,
      },
    });

    return;
  }

  next();
}
