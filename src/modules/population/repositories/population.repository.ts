import type {
  CreatePopulationRecordDto,
  UpdatePopulationRecordDto,
  PopulationRecordResponseDto,
} from "../dto/population.dto";

import type { Prisma } from "../../../generated/prisma/client";

import { prisma } from "../../../shared/prisma";
import { toAuditSnapshot } from "../../../shared/audit-snapshot";
import { createAuditLog } from "../../users-auth/services/audit-log.service";

// Convert database records into API responses
export function toPopulationRecordResponse(
  record: Prisma.PopulationRecordGetPayload<object>,
): PopulationRecordResponseDto {
  return {
    id: record.id,
    village_id: record.village_id,
    population_count: record.population_count,
    reference_date: record.reference_date,
    source_id: record.source_id,
    ...(record.notes !== null && { notes: record.notes }),
  };
}

// Repository contract
export interface PopulationRepository {
  create(
    input: CreatePopulationRecordDto,
    actorId: number,
  ): Promise<PopulationRecordResponseDto>;

  findHistoryByVillageId(
    villageId: number,
  ): Promise<PopulationRecordResponseDto[]>;

  findById(id: number): Promise<PopulationRecordResponseDto | null>;

  update(
    id: number,
    input: UpdatePopulationRecordDto,
    actorId: number,
  ): Promise<PopulationRecordResponseDto | null>;
}

// PostgreSQL implementation using Prisma
export class PrismaPopulationRepository implements PopulationRepository {
 // CREATE - Add a population record
  async create(
    input: CreatePopulationRecordDto,
    actorId: number,
  ): Promise<PopulationRecordResponseDto> {
    const record = await prisma.$transaction(async (tx) => {
      const createdRecord = await tx.populationRecord.create({
        data: {
          village_id: input.village_id,
          population_count: input.population_count,
          reference_date: input.reference_date,
          source_id: input.source_id,
          ...(input.notes !== undefined && {
            notes: input.notes,
          }),
        },
      });

      await createAuditLog(tx, {
        actorId,
        action: "CREATE",
        entityType: "PopulationRecord",
        entityId: createdRecord.id,
        newValues: toAuditSnapshot(createdRecord),
      });

      return createdRecord;
    });

    return toPopulationRecordResponse(record);
  }
 // READ - Get population history for a village
  async findHistoryByVillageId(
    villageId: number,
  ): Promise<PopulationRecordResponseDto[]> {
    const records = await prisma.populationRecord.findMany({
      where: {
        village_id: villageId,
      },
      orderBy: [
        {
          reference_date: "desc",
        },
        {
          id: "desc",
        },
      ],
    });

    return records.map(toPopulationRecordResponse);
  }
// READ - Get one population record by ID
  async findById(
    id: number,
  ): Promise<PopulationRecordResponseDto | null> {
    const record = await prisma.populationRecord.findUnique({
      where: { id },
    });

    if (record === null) {
      return null;
    }

    return toPopulationRecordResponse(record);
  }
  // UPDATE - Modify selected population record fields
  async update(
    id: number,
    input: UpdatePopulationRecordDto,
    actorId: number,
  ): Promise<PopulationRecordResponseDto | null> {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Population_Records" WHERE id = ${id} FOR UPDATE`;
        const oldRecord = await tx.populationRecord.findUnique({
          where: { id },
        });

        if (oldRecord === null) {
          return null;
        }

        const record = await tx.populationRecord.update({
          where: { id },
          data: {
            ...(input.population_count !== undefined && {
              population_count: input.population_count,
            }),

            ...(input.reference_date !== undefined && {
              reference_date: input.reference_date,
            }),

            ...(input.source_id !== undefined && {
              source_id: input.source_id,
            }),

            ...(input.notes !== undefined && {
              notes: input.notes,
            }),
          },
        });

        await createAuditLog(tx, {
          actorId,
          action: "UPDATE",
          entityType: "PopulationRecord",
          entityId: record.id,
          oldValues: toAuditSnapshot(oldRecord),
          newValues: toAuditSnapshot(record),
        });

        return toPopulationRecordResponse(record);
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
}