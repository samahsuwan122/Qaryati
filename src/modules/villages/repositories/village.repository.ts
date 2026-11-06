
import { prisma } from "../../../shared/database/prisma";
import type { CreateVillageDto } from "../dto/create-village.dto";
import type { UpdateVillageDto } from "../dto/update-village.dto";

export class VillageRepository {
  // Get all villages
  async findAll() {
    return prisma.village.findMany({
      select: {
        id: true,
        name_ar: true,
        name_en: true,
        description: true,
        latitude: true,
        longitude: true,
        administrative_area: {
          select: {
            id: true,
            name_ar: true,
            name_en: true,
          },
        },
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        id: "asc",
      },
    });
  }

  // Get a village by ID
  async findById(id: number) {
    return prisma.village.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        name_ar: true,
        name_en: true,
        name_origin: true,
        description: true,
        local_administration: true,
        latitude: true,
        longitude: true,
        elevation: true,
        land_area: true,
        administrative_area: {
          select: {
            id: true,
            name_ar: true,
            name_en: true,
          },
        },
        created_at: true,
        updated_at: true,
      },
    });
  }

  // Create a new village
  async createVillage(data: CreateVillageDto) {
    return prisma.village.create({
      data: {
        name_ar: data.name_ar,
        administrative_area_id: data.administrative_area_id,
        name_en: data.name_en,
        name_origin: data.name_origin,
        description: data.description,
        local_administration: data.local_administration,
        latitude: data.latitude,
        longitude: data.longitude,
        elevation: data.elevation,
        land_area: data.land_area,
      },
    });
  }

  // Update an existing village
  async updateVillage(id: number, data: UpdateVillageDto) {
    return prisma.village.update({
      where: {
        id,
      },
      data: {
        name_ar: data.name_ar,
        name_en: data.name_en,
        name_origin: data.name_origin,
        administrative_area_id: data.administrative_area_id,
        description: data.description,
        local_administration: data.local_administration,
        latitude: data.latitude,
        longitude: data.longitude,
        elevation: data.elevation,
        land_area: data.land_area,
      },
    });
  }

  // Find an administrative area by ID
  async findAdministrativeAreaById(id: number) {
    return prisma.administrativeArea.findUnique({
      where: {
        id,
      },
      select: {
        id: true,
        name_ar: true,
        name_en: true,
        area_type: true,
      },
    });
  }
}
