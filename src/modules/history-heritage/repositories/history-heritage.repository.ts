import type {
  CreateHistoricalEventDto,
  UpdateHistoricalEventDto,
  HistoricalEventResponseDto,
  CreateHeritageItemDto,
  UpdateHeritageItemDto,
  HeritageItemResponseDto,
} from "../dto/history-heritage.dto";

import type { Prisma } from "../../../generated/prisma/client";

import { prisma } from "../../../shared/prisma";

// Convert historical event records into API responses
export function toHistoricalEventResponse(
  record: Prisma.HistoricalEventGetPayload<object>,
): HistoricalEventResponseDto {
  return {
    id: record.id,
    village_id: record.village_id,
    title: record.title,
    description: record.description,
    event_date: record.event_date?.toISOString().slice(0, 10) ?? null,
    source_id: record.source_id,
  };
}

// Convert heritage item records into API responses
export function toHeritageItemResponse(
  record: Prisma.HeritageItemGetPayload<object>,
): HeritageItemResponseDto {
  return {
    id: record.id,
    village_id: record.village_id,
    name: record.name,
    description: record.description,
    category: record.category,
    source_id: record.source_id,
  };
}

// Repository contract
export interface HistoryHeritageRepository {
  createHistoricalEvent(
    input: CreateHistoricalEventDto,
  ): Promise<HistoricalEventResponseDto>;

  findHistoricalEventsByVillageId(
    villageId: number,
  ): Promise<HistoricalEventResponseDto[]>;

  findHistoricalEventById(
    id: number,
  ): Promise<HistoricalEventResponseDto | null>;

  updateHistoricalEvent(
    id: number,
    input: UpdateHistoricalEventDto,
  ): Promise<HistoricalEventResponseDto | null>;

  createHeritageItem(
    input: CreateHeritageItemDto,
  ): Promise<HeritageItemResponseDto>;

  findHeritageItemsByVillageId(
    villageId: number,
  ): Promise<HeritageItemResponseDto[]>;

  findHeritageItemById(
    id: number,
  ): Promise<HeritageItemResponseDto | null>;

  updateHeritageItem(
    id: number,
    input: UpdateHeritageItemDto,
  ): Promise<HeritageItemResponseDto | null>;
}

// PostgreSQL implementation using Prisma
export class PrismaHistoryHeritageRepository
  implements HistoryHeritageRepository
{
  // CREATE - Add a historical event
  async createHistoricalEvent(
    input: CreateHistoricalEventDto,
  ): Promise<HistoricalEventResponseDto> {
    const record = await prisma.historicalEvent.create({
      data: {
        village_id: input.village_id,
        title: input.title,
        description: input.description,
        event_date:
          input.event_date === undefined || input.event_date === null
            ? null
            : new Date(`${input.event_date}T00:00:00.000Z`),
        source_id: input.source_id,
      },
    });

    return toHistoricalEventResponse(record);
  }

  // READ - Get historical events for a village
  async findHistoricalEventsByVillageId(
    villageId: number,
  ): Promise<HistoricalEventResponseDto[]> {
    const records = await prisma.historicalEvent.findMany({
      where: {
        village_id: villageId,
      },
      orderBy: [
        {
          event_date: "desc",
        },
        {
          id: "desc",
        },
      ],
    });

    return records.map(toHistoricalEventResponse);
  }

  // READ - Get one historical event by ID
  async findHistoricalEventById(
    id: number,
  ): Promise<HistoricalEventResponseDto | null> {
    const record = await prisma.historicalEvent.findUnique({
      where: { id },
    });

    if (record === null) {
      return null;
    }

    return toHistoricalEventResponse(record);
  }

  // UPDATE - Modify selected historical event fields
  async updateHistoricalEvent(
    id: number,
    input: UpdateHistoricalEventDto,
  ): Promise<HistoricalEventResponseDto | null> {
    try {
      const record = await prisma.historicalEvent.update({
        where: { id },
        data: {
          ...(input.title !== undefined && {
            title: input.title,
          }),

          ...(input.description !== undefined && {
            description: input.description,
          }),

          ...(input.event_date !== undefined && {
            event_date:
              input.event_date === null
                ? null
                : new Date(`${input.event_date}T00:00:00.000Z`),
          }),

          ...(input.source_id !== undefined && {
            source_id: input.source_id,
          }),
        },
      });

      return toHistoricalEventResponse(record);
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

  // CREATE - Add a heritage item
  async createHeritageItem(
    input: CreateHeritageItemDto,
  ): Promise<HeritageItemResponseDto> {
    const record = await prisma.heritageItem.create({
      data: {
        village_id: input.village_id,
        name: input.name,
        description: input.description,
        category: input.category,
        source_id: input.source_id,
      },
    });

    return toHeritageItemResponse(record);
  }

  // READ - Get heritage items for a village
  async findHeritageItemsByVillageId(
    villageId: number,
  ): Promise<HeritageItemResponseDto[]> {
    const records = await prisma.heritageItem.findMany({
      where: {
        village_id: villageId,
      },
      orderBy: {
        id: "desc",
      },
    });

    return records.map(toHeritageItemResponse);
  }

  // READ - Get one heritage item by ID
  async findHeritageItemById(
    id: number,
  ): Promise<HeritageItemResponseDto | null> {
    const record = await prisma.heritageItem.findUnique({
      where: { id },
    });

    if (record === null) {
      return null;
    }

    return toHeritageItemResponse(record);
  }

  // UPDATE - Modify selected heritage item fields
  async updateHeritageItem(
    id: number,
    input: UpdateHeritageItemDto,
  ): Promise<HeritageItemResponseDto | null> {
    try {
      const record = await prisma.heritageItem.update({
        where: { id },
        data: {
          ...(input.name !== undefined && {
            name: input.name,
          }),

          ...(input.description !== undefined && {
            description: input.description,
          }),

          ...(input.category !== undefined && {
            category: input.category,
          }),

          ...(input.source_id !== undefined && {
            source_id: input.source_id,
          }),
        },
      });

      return toHeritageItemResponse(record);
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