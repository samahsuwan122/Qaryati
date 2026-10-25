import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import type { VillageRepository } from "../repositories/village.repository";

// Create a new village
export function makeCreateVillageService(
  repository: VillageRepository,
): (input: CreateVillageDto) => Promise<VillageResponseDto> {
  return async (input: CreateVillageDto): Promise<VillageResponseDto> => {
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

    return repository.create(villageData);
  };
}

// Get all villages
export function makeGetAllVillagesService(
  repository: VillageRepository,
): () => Promise<VillageResponseDto[]> {
  return async (): Promise<VillageResponseDto[]> => {
    return repository.findAll();
  };
}

// Get one village by ID
export function makeGetVillageByIdService(
  repository: VillageRepository,
): (id: number) => Promise<VillageResponseDto | null> {
  return async (id: number): Promise<VillageResponseDto | null> => {
    return repository.findById(id);
  };
}

// Search, filter, sort, and paginate villages
export function makeListVillagesService(
  repository: VillageRepository,
): (query: VillageListQueryDto) => Promise<VillageListResponseDto> {
  return async (
    query: VillageListQueryDto,
  ): Promise<VillageListResponseDto> => {
    const normalizedQuery: VillageListQueryDto = {
      ...query,
      ...(query.search !== undefined && {
        search: query.search.trim(),
      }),
    };

    return repository.findPage(normalizedQuery);
  };
}
