import type { RequestHandler } from "express";
import { AppError } from "../../../shared/errors/AppError";

export const normalizeVillageRequest: RequestHandler = (
  req,
  res,
  next,
) => {
  const body: unknown = req.body;

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    next();
    return;
  }

  const data = body as Record<string, unknown>;

  if (
    Object.prototype.hasOwnProperty.call(data, "administrative_area_id") &&
    Object.prototype.hasOwnProperty.call(data, "governorate_id")
  ) {
    next(new AppError(400, 'VALIDATION_ERROR', 'Provide only one administrative area field.', undefined));
    return;
  }

  if (
    Object.prototype.hasOwnProperty.call(data, "description") &&
    Object.prototype.hasOwnProperty.call(data, "location_description")
  ) {
    next(new AppError(400, 'VALIDATION_ERROR', 'Provide only one description field.', undefined));
    return;
  }

  const normalized = { ...data };

  // Actor identity is always populated from the verified request context.
  delete normalized.actorId;

  if (Object.prototype.hasOwnProperty.call(data, "administrative_area_id")) {
    normalized.governorate_id = data.administrative_area_id;
    delete normalized.administrative_area_id;
  }

  if (Object.prototype.hasOwnProperty.call(data, "description")) {
    normalized.location_description = data.description;
    delete normalized.description;
  }

  req.body = normalized;
  next();
};

