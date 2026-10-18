import type { CreateVillageDto, VillageResponseDto } from "../dto/village.dto";

import type { VillageRepository } from "../repositories/village.repository";

export function makeCreateVillageService(
  repository: VillageRepository,
): (input: CreateVillageDto) => Promise<VillageResponseDto> {
  return async (input: CreateVillageDto): Promise<VillageResponseDto> => {
    // Normalize and select the allowed village fields.
    const villageData: CreateVillageDto = {
      name_ar: input.name_ar.trim(),
      governorate_id: input.governorate_id,

      ...(input.name_en !== undefined && {
        name_en: input.name_en.trim(),
      }),

      ...(input.name_origin !== undefined && {
        name_origin: input.name_origin.trim(),
      }),

      ...(input.location_description !== undefined && {
        location_description: input.location_description.trim(),
      }),

      ...(input.local_administration !== undefined && {
        local_administration: input.local_administration.trim(),
      }),

      ...(input.latitude !== undefined && {
        latitude: input.latitude,
      }),

      ...(input.longitude !== undefined && {
        longitude: input.longitude,
      }),
    };

    // Delegate persistence to the repository.
    return repository.create(villageData);
  };
}
