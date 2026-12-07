import { AppError } from "../../../shared/errors/AppError";
import type { RequestHandler } from "express";
import { authenticatedActorId } from "../../users-auth/middleware/auth.middleware";

import type { VillageDeleteResult } from "../repositories/village.repository";

// Contract for deleting a village
type DeleteVillageUseCase = (id: number, actorId: number) => Promise<VillageDeleteResult>;

// DELETE - Delete a village by ID
export function makeDeleteVillageController(
  deleteVillage: DeleteVillageUseCase,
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

      // Validate village ID
      if (typeof rawId !== "string" || !/^[0-9]+$/.test(rawId)) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid village ID', undefined));
        return;
      }

      const id = Number(rawId);

      if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
        next(new AppError(400, 'VALIDATION_ERROR', 'Invalid village ID', undefined));
        return;
      }

      // Delete village using the service
      const result = await deleteVillage(id, actorId);

      // Village not found
      if (result === "not_found") {
        next(new AppError(404, 'NOT_FOUND', 'Village not found', undefined));
        return;
      }

      // Village has related records
      if (result === "has_dependencies") {
        next(new AppError(409, 'CONFLICT', 'Cannot delete village because it has related data', undefined));
        return;
      }

      // Village deleted successfully
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
