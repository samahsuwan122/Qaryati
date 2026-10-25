import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import type { Prisma } from "../../../generated/prisma/client";

import { prisma } from "../../../shared/prisma";

// Convert database village data into API response format
function toVillageResponse(village: {
  id: number;
  name_ar: string;
  name_en: string | null;
  name_origin: string | null;
  administrative_area_id: number;
  description: string | null;
  local_administration: string | null;
  latitude: { toNumber(): number } | null;
  longitude: { toNumber(): number } | null;
}): VillageResponseDto {
  return {
    id: village.id,
    name_ar: village.name_ar,
    governorate_id: village.administrative_area_id,

    ...(village.name_en !== null && {
      name_en: village.name_en,
    }),

    ...(village.name_origin !== null && {
      name_origin: village.name_origin,
    }),

    ...(village.description !== null && {
      location_description: village.description,
    }),

    ...(village.local_administration !== null && {
      local_administration: village.local_administration,
    }),

    ...(village.latitude !== null && {
      latitude: village.latitude.toNumber(),
    }),

    ...(village.longitude !== null && {
      longitude: village.longitude.toNumber(),
    }),
  };
}

// Repository contract
export interface VillageRepository {
  create(input: CreateVillageDto): Promise<VillageResponseDto>;

  findAll(): Promise<VillageResponseDto[]>;

  findById(id: number): Promise<VillageResponseDto | null>;

  findPage(query: VillageListQueryDto): Promise<VillageListResponseDto>;
}

// PostgreSQL implementation using Prisma
export class PrismaVillageRepository implements VillageRepository {
  // Create a village
  async create(input: CreateVillageDto): Promise<VillageResponseDto> {
    const village = await prisma.village.create({
      data: {
        name_ar: input.name_ar,
        administrative_area_id: input.governorate_id,

        ...(input.name_en !== undefined && {
          name_en: input.name_en,
        }),

        ...(input.name_origin !== undefined && {
          name_origin: input.name_origin,
        }),

        ...(input.location_description !== undefined && {
          description: input.location_description,
        }),

        ...(input.local_administration !== undefined && {
          local_administration: input.local_administration,
        }),

        ...(input.latitude !== undefined && {
          latitude: input.latitude,
        }),

        ...(input.longitude !== undefined && {
          longitude: input.longitude,
        }),
      },
    });

    return toVillageResponse(village);
  }

  // Get all villages
  async findAll(): Promise<VillageResponseDto[]> {
    const villages = await prisma.village.findMany({
      orderBy: {
        id: "asc",
      },
    });

    return villages.map(toVillageResponse);
  }

  // Get one village by ID
  async findById(id: number): Promise<VillageResponseDto | null> {
    const village = await prisma.village.findUnique({
      where: {
        id,
      },
    });

    if (village === null) {
      return null;
    }

    return toVillageResponse(village);
  }

  // Search, filter, sort, and paginate villages
  async findPage(query: VillageListQueryDto): Promise<VillageListResponseDto> {
    // Search and governorate filters
    const where: Prisma.VillageWhereInput = {};

    if (query.search) {
      where.OR = [
        {
          name_ar: {
            contains: query.search,
            mode: "insensitive",
          },
        },
        {
          name_en: {
            contains: query.search,
            mode: "insensitive",
          },
        },
      ];
    }

    if (query.governorate_id !== undefined) {
      where.administrative_area_id = query.governorate_id;
    }

    // Sorting with a stable ID tie-breaker
    let orderBy: Prisma.VillageOrderByWithRelationInput[];

    if (query.sort === "name_ar") {
      orderBy = [{ name_ar: query.order }, { id: "asc" }];
    } else if (query.sort === "name_en") {
      orderBy = [{ name_en: query.order }, { id: "asc" }];
    } else {
      orderBy = [{ id: query.order }];
    }

    // Pagination
    const skip = (query.page - 1) * query.limit;

    // Fetch page data and total matching count
    const [villages, total] = await prisma.$transaction([
      prisma.village.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
      }),

      prisma.village.count({
        where,
      }),
    ]);

    return {
      data: villages.map(toVillageResponse),

      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}
