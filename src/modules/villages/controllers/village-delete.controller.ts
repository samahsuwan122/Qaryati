import type { RequestHandler } from "express";

import type { VillageDeleteResult } from "../repositories/village.repository";

// Contract for deleting a village
type DeleteVillageUseCase = (id: number) => Promise<VillageDeleteResult>;

// DELETE - Delete a village by ID
export function makeDeleteVillageController(
  deleteVillage: DeleteVillageUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      // Get village ID from URL
      const rawId = req.params.id;

      // Validate village ID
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

      // Delete village using the service
      const result = await deleteVillage(id);

      // Village not found
      if (result === "not_found") {
        res.status(404).json({
          message: "Village not found",
        });
        return;
      }

      // Village has related records
      if (result === "has_dependencies") {
        res.status(409).json({
          message: "Cannot delete village because it has related data",
        });
        return;
      }

      // Village deleted successfully
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
