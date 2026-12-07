import { AppError } from "../../../shared/errors/AppError";
import type { RequestHandler } from "express";
import { authenticatedActorId } from "../../users-auth/middleware/auth.middleware";

import type { CreateVillageDto, VillageResponseDto } from "../dto/village.dto";

// Contract for the update village service
type UpdateVillageUseCase = (
  id: number,
  input: Partial<CreateVillageDto>,
  actorId: number,
) => Promise<VillageResponseDto | null>;

// PATCH - Update a village by ID
export function makeUpdateVillageController(
  updateVillage: UpdateVillageUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const actorId = authenticatedActorId(req);
      if (actorId === null) {
        next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.', undefined));
        return;
      }
      // Get village ID from URL
      const rawId = req.params.id;

      // Validate village ID format
      if (typeof rawId !== "string" || !/^[0-9]+$/.test(rawId)) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid village ID', undefined));
        return;
      }

      const id = Number(rawId);

      if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid village ID', undefined));
        return;
      }

      // Get validated update data
      const input = req.body as Partial<CreateVillageDto>;

      // Update village using the service
      const village = await updateVillage(id, input, actorId);

      // Village not found
      if (village === null) {
        next(new AppError(404, 'NOT_FOUND', 'Village not found', undefined));
        return;
      }

      // Return updated village
      res.status(200).json(village);
    } catch (error) {
      next(error);
    }
  };
}
