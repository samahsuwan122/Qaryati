import type {
  CreateHistoricalEventDto,
  UpdateHistoricalEventDto,
  HistoricalEventResponseDto,
  CreateHeritageItemDto,
  UpdateHeritageItemDto,
  HeritageItemResponseDto,
} from "../dto/history-heritage.dto";

import type {
  HistoryHeritageRepository,
} from "../repositories/history-heritage.repository";

// CREATE - Add a historical event
export function makeCreateHistoricalEventService(
  repository: HistoryHeritageRepository,
): (
  input: CreateHistoricalEventDto,
) => Promise<HistoricalEventResponseDto> {
  return async (
    input: CreateHistoricalEventDto,
  ): Promise<HistoricalEventResponseDto> => {
    const eventData: CreateHistoricalEventDto = {
      ...input,
      title: input.title.trim(),
      description: input.description.trim(),
    };

    return repository.createHistoricalEvent(eventData);
  };
}

// READ - Get historical events for a village
export function makeGetHistoricalEventsService(
  repository: HistoryHeritageRepository,
): (
  villageId: number,
) => Promise<HistoricalEventResponseDto[]> {
  return async (
    villageId: number,
  ): Promise<HistoricalEventResponseDto[]> => {
    return repository.findHistoricalEventsByVillageId(villageId);
  };
}

// READ - Get one historical event by ID
export function makeGetHistoricalEventByIdService(
  repository: HistoryHeritageRepository,
): (
  id: number,
) => Promise<HistoricalEventResponseDto | null> {
  return async (
    id: number,
  ): Promise<HistoricalEventResponseDto | null> => {
    return repository.findHistoricalEventById(id);
  };
}

// UPDATE - Modify a historical event
export function makeUpdateHistoricalEventService(
  repository: HistoryHeritageRepository,
): (
  id: number,
  input: UpdateHistoricalEventDto,
) => Promise<HistoricalEventResponseDto | null> {
  return async (
    id: number,
    input: UpdateHistoricalEventDto,
  ): Promise<HistoricalEventResponseDto | null> => {
    const eventData: UpdateHistoricalEventDto = {
      ...input,
      ...(input.title !== undefined && {
        title: input.title.trim(),
      }),
      ...(input.description !== undefined && {
        description: input.description.trim(),
      }),
    };

    return repository.updateHistoricalEvent(id, eventData);
  };
}

// CREATE - Add a heritage item
export function makeCreateHeritageItemService(
  repository: HistoryHeritageRepository,
): (
  input: CreateHeritageItemDto,
) => Promise<HeritageItemResponseDto> {
  return async (
    input: CreateHeritageItemDto,
  ): Promise<HeritageItemResponseDto> => {
    const heritageData: CreateHeritageItemDto = {
      ...input,
      name: input.name.trim(),
      description: input.description.trim(),
      category: input.category.trim(),
    };

    return repository.createHeritageItem(heritageData);
  };
}

// READ - Get heritage items for a village
export function makeGetHeritageItemsService(
  repository: HistoryHeritageRepository,
): (
  villageId: number,
) => Promise<HeritageItemResponseDto[]> {
  return async (
    villageId: number,
  ): Promise<HeritageItemResponseDto[]> => {
    return repository.findHeritageItemsByVillageId(villageId);
  };
}

// READ - Get one heritage item by ID
export function makeGetHeritageItemByIdService(
  repository: HistoryHeritageRepository,
): (
  id: number,
) => Promise<HeritageItemResponseDto | null> {
  return async (
    id: number,
  ): Promise<HeritageItemResponseDto | null> => {
    return repository.findHeritageItemById(id);
  };
}

// UPDATE - Modify a heritage item
export function makeUpdateHeritageItemService(
  repository: HistoryHeritageRepository,
): (
  id: number,
  input: UpdateHeritageItemDto,
) => Promise<HeritageItemResponseDto | null> {
  return async (
    id: number,
    input: UpdateHeritageItemDto,
  ): Promise<HeritageItemResponseDto | null> => {
    const heritageData: UpdateHeritageItemDto = {
      ...input,
      ...(input.name !== undefined && {
        name: input.name.trim(),
      }),
      ...(input.description !== undefined && {
        description: input.description.trim(),
      }),
      ...(input.category !== undefined && {
        category: input.category.trim(),
      }),
    };

    return repository.updateHeritageItem(id, heritageData);
  };
}