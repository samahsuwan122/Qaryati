import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError";

export { globalErrorHandler as errorHandler } from "../errors/global-error-handler";

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    new AppError(
      404,
      "ROUTE_NOT_FOUND",
      `Route ${req.method} ${req.originalUrl} not found`,
    ),
  );
}
