import type { RequestHandler } from "express";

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
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Provide only one administrative area field.",
      },
    });
    return;
  }

  if (
    Object.prototype.hasOwnProperty.call(data, "description") &&
    Object.prototype.hasOwnProperty.call(data, "location_description")
  ) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Provide only one description field.",
      },
    });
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

