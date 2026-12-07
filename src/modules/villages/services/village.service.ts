
import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import type {
  VillageRepository,
  VillageDeleteResult,
} from "../repositories/village.repository";

import { HttpError } from "../../../shared/errors/http-error";
import { finishVillageCreateStage, startVillageCreateStage } from "../../../shared/performance/stage-timing";

// CREATE - Create a new village
export function makeCreateVillageService(
  repository: VillageRepository,
): (input: CreateVillageDto, actorId: number) => Promise<VillageResponseDto> {
  return async (input: CreateVillageDto, actorId: number): Promise<VillageResponseDto> => {
    const serviceStartedAt = startVillageCreateStage();
    try {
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

        ...(input.elevation !== undefined && { elevation: input.elevation }),
        ...(input.land_area !== undefined && { land_area: input.land_area }),

        ...(input.latitude !== undefined && {
          latitude: input.latitude,
        }),

        ...(input.longitude !== undefined && {
          longitude: input.longitude,
        }),
      };

      return await repository.create(villageData, actorId);
    } finally {
      finishVillageCreateStage("serviceCreate", serviceStartedAt);
    }
  };
}

// READ - Get all villages
export function makeGetAllVillagesService(
  repository: VillageRepository,
): () => Promise<VillageResponseDto[]> {
  return async (): Promise<VillageResponseDto[]> => {
    return repository.findAll();
  };
}

// READ - Get one village by ID
export function makeGetVillageByIdService(
  repository: VillageRepository,
): (id: number) => Promise<VillageResponseDto | null> {
  return async (id: number): Promise<VillageResponseDto | null> => {
    return repository.findById(id);
  };
}

// READ - Search, filter, sort, and paginate villages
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

// UPDATE - Modify selected village fields
export function makeUpdateVillageService(
  repository: VillageRepository,
): (
  id: number,
  input: Partial<CreateVillageDto>,
  actorId: number,
) => Promise<VillageResponseDto | null> {
  return async (
    id: number,
    input: Partial<CreateVillageDto>,
    actorId: number,
  ): Promise<VillageResponseDto | null> => {

    // Check administrative area only when it is being changed
    if (input.governorate_id !== undefined) {
      const areaExists = await repository.administrativeAreaExists(
        input.governorate_id,
      );

      if (!areaExists) {
        throw new HttpError(
          400,
          "Administrative area does not exist.",
        );
      }
    }

    const villageData: Partial<CreateVillageDto> = {
      ...(input.name_ar !== undefined && {
        name_ar: input.name_ar.trim(),
      }),

      ...(input.name_en !== undefined && {
        name_en: input.name_en.trim(),
      }),

      ...(input.name_origin !== undefined && {
        name_origin: input.name_origin.trim(),
      }),

      ...(input.governorate_id !== undefined && {
        governorate_id: input.governorate_id,
      }),

      ...(input.location_description !== undefined && {
        location_description: input.location_description.trim(),
      }),

      ...(input.local_administration !== undefined && {
        local_administration: input.local_administration.trim(),
      }),

      ...(input.elevation !== undefined && { elevation: input.elevation }),
      ...(input.land_area !== undefined && { land_area: input.land_area }),

      ...(input.latitude !== undefined && {
        latitude: input.latitude,
      }),

      ...(input.longitude !== undefined && {
        longitude: input.longitude,
      }),
    };

    return repository.update(id, villageData, actorId);
  };
}

// DELETE - Delete a village safely
export function makeDeleteVillageService(
  repository: VillageRepository,
): (id: number, actorId: number) => Promise<VillageDeleteResult> {
  return async (id: number, actorId: number): Promise<VillageDeleteResult> => {
    return repository.deleteById(id, actorId);
  };
}
