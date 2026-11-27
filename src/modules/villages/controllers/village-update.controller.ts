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
        res.status(401).json({ status: "error", message: "Authentication is required." });
        return;
      }
      // Get village ID from URL
      const rawId = req.params.id;

      // Validate village ID format
      if (typeof rawId !== "string" || !/^[0-9]+$/.test(rawId)) {
        res.status(400).json({
          message: "Invalid village ID",
        });
        return;
      }

      const id = Number(rawId);

      if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
        res.status(400).json({
          message: "Invalid village ID",
        });
        return;
      }

      // Get validated update data
      const input = req.body as Partial<CreateVillageDto>;

      // Update village using the service
      const village = await updateVillage(id, input, actorId);

      // Village not found
      if (village === null) {
        res.status(404).json({
          message: "Village not found",
        });
        return;
      }

      // Return updated village
      res.status(200).json(village);
    } catch (error) {
      next(error);
    }
  };
}
