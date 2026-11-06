
import type { Request, Response, NextFunction } from "express";
import { VillageService } from "../services/village.service";
import type { CreateVillageDto } from "../dto/create-village.dto";
import type { UpdateVillageDto } from "../dto/update-village.dto";
import { HttpError } from "../../../shared/errors/http-error";

export class VillageController {
  constructor(
    private readonly villageService: VillageService
  ) {}

  // Get all villages
  getAllVillages = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const villages = await this.villageService.getAllVillages();

      res.status(200).json({
        status: "success",
        data: villages,
      });
    } catch (error) {
      next(error);
    }
  };

  // Get a village by ID
  getVillageById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const rawId = req.params.id;

      if (
        typeof rawId !== "string" ||
        !/^[1-9]\d*$/.test(rawId)
      ) {
        throw new HttpError(
          400,
          "Valid village ID is required."
        );
      }

      const id = Number(rawId);

      const village = await this.villageService.getVillageById(id);

      res.status(200).json({
        status: "success",
        data: village,
      });
    } catch (error) {
      next(error);
    }
  };

  // Create a new village
  createVillage = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const data = req.body as CreateVillageDto;

      const village = await this.villageService.createVillage(data);

      res.status(201).json({
        status: "success",
        data: village,
      });
    } catch (error) {
      next(error);
    }
  };

  // Update an existing village
  updateVillage = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const rawId = req.params.id;

      if (
        typeof rawId !== "string" ||
        !/^[1-9]\d*$/.test(rawId)
      ) {
        throw new HttpError(
          400,
          "Valid village ID is required."
        );
      }

      const id = Number(rawId);
      const data = req.body as UpdateVillageDto;

      const village = await this.villageService.updateVillage(
        id,
        data
      );

      res.status(200).json({
        status: "success",
        data: village,
      });
    } catch (error) {
      next(error);
    }
  };
}
