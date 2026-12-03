import { Request, Response } from "express";
import { AppError } from "../../shared/errors/AppError";
import { geocodingService } from "./index";
import { geocodeQuerySchema } from "./integrations.schema";

export const integrationsController = {
  async geocode(req: Request, res: Response) {
    const { q } = geocodeQuerySchema.parse(req.query);
    const result = await geocodingService.geocode(q);
    if (!result) {
      throw new AppError(404, "LOCATION_NOT_FOUND", "No matching location was found.");
    }
    res.status(200).json({ status: "success", data: result });
  },
};
