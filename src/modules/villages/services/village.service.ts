
import { VillageRepository } from "../repositories/village.repository";
import type { CreateVillageDto } from "../dto/create-village.dto";
import type { UpdateVillageDto } from "../dto/update-village.dto";
import { HttpError } from "../../../shared/errors/http-error";

export class VillageService {
  constructor(
    private readonly villageRepository = new VillageRepository()
  ) {}

  // Get all villages
  async getAllVillages() {
    return this.villageRepository.findAll();
  }

  // Get a village by ID
  async getVillageById(id: number) {
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new HttpError(
        400,
        "Valid village ID is required."
      );
    }

    const village = await this.villageRepository.findById(id);

    if (!village) {
      throw new HttpError(404, "Village not found.");
    }

    return village;
  }

  // Create a new village
  async createVillage(data: CreateVillageDto) {
    // Validate request body
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      throw new HttpError(400, "Invalid village data.");
    }

    // Validate Arabic village name
    if (
      typeof data.name_ar !== "string" ||
      !data.name_ar.trim()
    ) {
      throw new HttpError(
        400,
        "Village Arabic name is required."
      );
    }

    // Validate administrative area ID
    if (
      !Number.isInteger(data.administrative_area_id) ||
      data.administrative_area_id <= 0
    ) {
      throw new HttpError(
        400,
        "Valid administrative area ID is required."
      );
    }

    // Validate optional text fields
    const optionalTextFields = [
      "name_en",
      "name_origin",
      "description",
      "local_administration",
    ] as const;

    for (const field of optionalTextFields) {
      const value = data[field];

      if (
        value !== undefined &&
        typeof value !== "string"
      ) {
        throw new HttpError(
          400,
          `${field} must be a string.`
        );
      }
    }

    // Validate latitude
    if (
      data.latitude !== undefined &&
      (
        typeof data.latitude !== "number" ||
        !Number.isFinite(data.latitude) ||
        data.latitude < -90 ||
        data.latitude > 90
      )
    ) {
      throw new HttpError(
        400,
        "Latitude must be between -90 and 90."
      );
    }

    // Validate longitude
    if (
      data.longitude !== undefined &&
      (
        typeof data.longitude !== "number" ||
        !Number.isFinite(data.longitude) ||
        data.longitude < -180 ||
        data.longitude > 180
      )
    ) {
      throw new HttpError(
        400,
        "Longitude must be between -180 and 180."
      );
    }

    // Validate elevation
    if (
      data.elevation !== undefined &&
      !Number.isInteger(data.elevation)
    ) {
      throw new HttpError(
        400,
        "Elevation must be an integer."
      );
    }

    // Validate land area
    if (
      data.land_area !== undefined &&
      (
        typeof data.land_area !== "number" ||
        !Number.isFinite(data.land_area) ||
        data.land_area < 0
      )
    ) {
      throw new HttpError(
        400,
        "Land area must be a non-negative number."
      );
    }

    // Check if administrative area exists
    const administrativeArea =
      await this.villageRepository.findAdministrativeAreaById(
        data.administrative_area_id
      );

    if (!administrativeArea) {
      throw new HttpError(
        400,
        "Administrative area does not exist."
      );
    }

    // Create village
    return this.villageRepository.createVillage({
      ...data,
      name_ar: data.name_ar.trim(),
    });
  }

  // Update an existing village
  async updateVillage(id: number, data: UpdateVillageDto) {
    // Validate village ID and check existence
    await this.getVillageById(id);

    // Validate request body
    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      throw new HttpError(400, "Invalid village data.");
    }

    const allowedFields = [
      "name_ar",
      "name_en",
      "name_origin",
      "administrative_area_id",
      "description",
      "local_administration",
      "latitude",
      "longitude",
      "elevation",
      "land_area",
    ] as const;

    // Reject unknown fields
    const providedFields = Object.keys(data);

    if (
      providedFields.length === 0 ||
      providedFields.some(
        (field) =>
          !allowedFields.includes(
            field as (typeof allowedFields)[number]
          )
      )
    ) {
      throw new HttpError(
        400,
        "No valid village fields provided."
      );
    }

    // Validate Arabic name when provided
    if (data.name_ar !== undefined) {
      if (
        typeof data.name_ar !== "string" ||
        !data.name_ar.trim()
      ) {
        throw new HttpError(
          400,
          "Village Arabic name cannot be empty."
        );
      }
    }

    // Validate optional text fields
    const optionalTextFields = [
      "name_en",
      "name_origin",
      "description",
      "local_administration",
    ] as const;

    for (const field of optionalTextFields) {
      const value = data[field];

      if (
        value !== undefined &&
        value !== null &&
        typeof value !== "string"
      ) {
        throw new HttpError(
          400,
          `${field} must be a string or null.`
        );
      }
    }

    // Validate administrative area when provided
    if (data.administrative_area_id !== undefined) {
      if (
        !Number.isSafeInteger(data.administrative_area_id) ||
        data.administrative_area_id <= 0
      ) {
        throw new HttpError(
          400,
          "Valid administrative area ID is required."
        );
      }

      const administrativeArea =
        await this.villageRepository.findAdministrativeAreaById(
          data.administrative_area_id
        );

      if (!administrativeArea) {
        throw new HttpError(
          400,
          "Administrative area does not exist."
        );
      }
    }

    // Validate latitude
    if (
      data.latitude !== undefined &&
      data.latitude !== null &&
      (
        typeof data.latitude !== "number" ||
        !Number.isFinite(data.latitude) ||
        data.latitude < -90 ||
        data.latitude > 90
      )
    ) {
      throw new HttpError(
        400,
        "Latitude must be between -90 and 90."
      );
    }

    // Validate longitude
    if (
      data.longitude !== undefined &&
      data.longitude !== null &&
      (
        typeof data.longitude !== "number" ||
        !Number.isFinite(data.longitude) ||
        data.longitude < -180 ||
        data.longitude > 180
      )
    ) {
      throw new HttpError(
        400,
        "Longitude must be between -180 and 180."
      );
    }

    // Validate elevation
    if (
      data.elevation !== undefined &&
      data.elevation !== null &&
      !Number.isSafeInteger(data.elevation)
    ) {
      throw new HttpError(
        400,
        "Elevation must be an integer or null."
      );
    }

    // Validate land area
    if (
      data.land_area !== undefined &&
      data.land_area !== null &&
      (
        typeof data.land_area !== "number" ||
        !Number.isFinite(data.land_area) ||
        data.land_area < 0
      )
    ) {
      throw new HttpError(
        400,
        "Land area must be a non-negative number."
      );
    }

    // Update only the provided fields
    return this.villageRepository.updateVillage(id, {
      ...data,
      ...(data.name_ar !== undefined
        ? { name_ar: data.name_ar.trim() }
        : {}),
    });
  }
}
