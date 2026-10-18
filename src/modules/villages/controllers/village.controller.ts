import type { RequestHandler } from "express";

import type { CreateVillageDto, VillageResponseDto } from "../dto/village.dto";

// Contract for the village creation operation.
type CreateVillageUseCase = (
  input: CreateVillageDto,
) => Promise<VillageResponseDto>;

// Create a controller using a provided service operation.
export function makeCreateVillageController(
  createVillage: CreateVillageUseCase,
): RequestHandler {
  return async (req, res, next) => {
    try {
      // The validation middleware checks the request first.
      const input = req.body as CreateVillageDto;

      // Delegate business work to the service.
      const village = await createVillage(input);

      // Return the created village.
      res.status(201).json(village);
    } catch (error) {
      // Forward errors to Express error handling.
      next(error);
    }
  };
}
