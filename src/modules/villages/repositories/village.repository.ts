import type {
  CreateVillageDto,
  VillageResponseDto,
  VillageListQueryDto,
  VillageListResponseDto,
} from "../dto/village.dto";

import type { Prisma } from "../../../generated/prisma/client";

import { prisma } from "../../../shared/database/prisma";
import { toAuditSnapshot } from "../../../shared/audit-snapshot";
import { HttpError } from "../../../shared/errors/http-error";
import { createAuditLog } from "../../users-auth/services/audit-log.service";
import { finishVillageCreateStage, startVillageCreateStage } from "../../../shared/performance/stage-timing";

// Result of attempting to delete a village
export type VillageDeleteResult = "deleted" | "not_found" | "has_dependencies";

// Convert database records into API responses
export function toVillageResponse(village: {
  id: number;
  name_ar: string;
  name_en: string | null;
  name_origin: string | null;
  administrative_area_id: number;
  description: string | null;
  local_administration: string | null;
  latitude: { toNumber(): number } | null;
  longitude: { toNumber(): number } | null;
  elevation: number | null;
  land_area: { toNumber(): number } | null;
}): VillageResponseDto {
  return {
    ...(village.elevation !== null && { elevation: village.elevation }),
    ...(village.land_area !== null && { land_area: village.land_area.toNumber() }),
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
  administrativeAreaExists(id: number): Promise<boolean>;
  create(input: CreateVillageDto, actorId: number): Promise<VillageResponseDto>;

  findAll(): Promise<VillageResponseDto[]>;

  findById(id: number): Promise<VillageResponseDto | null>;

  findPage(query: VillageListQueryDto): Promise<VillageListResponseDto>;

  update(
    id: number,
    input: Partial<CreateVillageDto>,
    actorId: number,
  ): Promise<VillageResponseDto | null>;

  deleteById(id: number, actorId: number): Promise<VillageDeleteResult>;
}

const VILLAGE_ADMINISTRATIVE_AREA_FOREIGN_KEY =
  "Villages_administrative_area_id_fkey";

export function missingAdministrativeAreaError(error: unknown): HttpError | null {
  if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "P2003") {
    return null;
  }

  const message = "message" in error && typeof error.message === "string"
    ? error.message
    : "";
  if (!message.includes(`constraint: \`${VILLAGE_ADMINISTRATIVE_AREA_FOREIGN_KEY}\``)) {
    return null;
  }

  return new HttpError(400, "Administrative area does not exist.");
}

// PostgreSQL implementation using Prisma
export class PrismaVillageRepository implements VillageRepository {
  constructor(private readonly db = prisma) {}

  async administrativeAreaExists(id: number): Promise<boolean> {
    const area = await this.db.administrativeArea.findUnique({
      where: { id },
      select: { id: true },
    });

    return area !== null;
  }
  // CREATE - Add a village
  async create(input: CreateVillageDto, actorId: number): Promise<VillageResponseDto> {
    const transactionStartedAt = startVillageCreateStage();
    try {
      try {
        return await this.db.$transaction(async (tx) => {
          const villageCreateStartedAt = startVillageCreateStage();
          let village: Awaited<ReturnType<typeof tx.village.create>>;
          try {
            village = await tx.village.create({
              data: {
                ...(input.elevation !== undefined && { elevation: input.elevation }),
                ...(input.land_area !== undefined && { land_area: input.land_area }),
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
          } finally {
            finishVillageCreateStage("tx.village.create", villageCreateStartedAt);
          }
          const auditStartedAt = startVillageCreateStage();
          try {
            await createAuditLog(tx, {
              actorId,
              action: "CREATE",
              entityType: "Village",
              entityId: village.id,
              newValues: toAuditSnapshot(village),
            });
          } finally {
            finishVillageCreateStage("createAuditLog", auditStartedAt);
          }
          return toVillageResponse(village);
        });
      } catch (error) {
        const areaError = missingAdministrativeAreaError(error);
        if (areaError) throw areaError;
        throw error;
      }
    } finally {
      finishVillageCreateStage("transaction", transactionStartedAt);
    }
  }

  // READ - Get all villages
  async findAll(): Promise<VillageResponseDto[]> {
    const villages = await this.db.village.findMany({
      orderBy: {
        id: "asc",
      },
    });

    return villages.map(toVillageResponse);
  }

  // READ - Get one village by ID
  async findById(id: number): Promise<VillageResponseDto | null> {
    const village = await this.db.village.findUnique({
      where: { id },
    });

    if (village === null) {
      return null;
    }

    return toVillageResponse(village);
  }

  // READ - Search, filter, sort, and paginate villages
  async findPage(query: VillageListQueryDto): Promise<VillageListResponseDto> {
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

    let orderBy: Prisma.VillageOrderByWithRelationInput[];

    if (query.sort === "name_ar") {
      orderBy = [{ name_ar: query.order }, { id: "asc" }];
    } else if (query.sort === "name_en") {
      orderBy = [{ name_en: query.order }, { id: "asc" }];
    } else {
      orderBy = [{ id: query.order }];
    }

    const skip = (query.page - 1) * query.limit;

    const [villages, total] = await this.db.$transaction([
      this.db.village.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
      }),

      this.db.village.count({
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

  // UPDATE - Modify selected village fields
  async update(
    id: number,
    input: Partial<CreateVillageDto>,
    actorId: number,
  ): Promise<VillageResponseDto | null> {
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Villages" WHERE id = ${id} FOR UPDATE`;
        const oldVillage = await tx.village.findUnique({ where: { id } });
        if (!oldVillage) return null;

        const village = await tx.village.update({
          where: { id },

          data: {
            ...(input.elevation !== undefined && { elevation: input.elevation }),
            ...(input.land_area !== undefined && { land_area: input.land_area }),
            ...(input.name_ar !== undefined && {
              name_ar: input.name_ar,
            }),

            ...(input.name_en !== undefined && {
              name_en: input.name_en,
            }),

            ...(input.name_origin !== undefined && {
              name_origin: input.name_origin,
            }),

            ...(input.governorate_id !== undefined && {
              administrative_area_id: input.governorate_id,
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
        await createAuditLog(tx, {
          actorId,
          action: "UPDATE",
          entityType: "Village",
          entityId: village.id,
          oldValues: toAuditSnapshot(oldVillage),
          newValues: toAuditSnapshot(village),
        });
        return toVillageResponse(village);
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2025"
      ) {
        return null;
      }

      throw error;
    }
  }

  // DELETE - Delete a village while protecting relations
  async deleteById(id: number, actorId: number): Promise<VillageDeleteResult> {
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Villages" WHERE id = ${id} FOR UPDATE`;
        const oldVillage = await tx.village.findUnique({ where: { id } });
        if (!oldVillage) return "not_found";
        try {
          await tx.village.delete({ where: { id } });
        } catch (error) {
          if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
            return "has_dependencies";
          }
          throw error;
        }
        await createAuditLog(tx, {
          actorId,
          action: "DELETE",
          entityType: "Village",
          entityId: id,
          oldValues: toAuditSnapshot(oldVillage),
        });
        return "deleted";
      });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error) {
        // Village does not exist
        if (error.code === "P2025") {
          return "not_found";
        }

      }

      // Unexpected database errors must not be hidden
      throw error;
    }
  }
}
