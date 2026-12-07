import type {
  CreatePopulationRecordDto,
  UpdatePopulationRecordDto,
  PopulationRecordResponseDto,
} from "../dto/population.dto";

import type {
  PopulationRepository,
} from "../repositories/population.repository";

// CREATE - Add a population record
export function makeCreatePopulationRecordService(
  repository: PopulationRepository,
): (
  input: CreatePopulationRecordDto,
  actorId: number,
) => Promise<PopulationRecordResponseDto> {
  return async (
    input: CreatePopulationRecordDto,
    actorId: number,
  ): Promise<PopulationRecordResponseDto> => {
    const populationData: CreatePopulationRecordDto = {
      ...input,
      ...(input.notes !== undefined && {
        notes: input.notes.trim(),
      }),
    };

    return repository.create(populationData, actorId);
  };
}
// READ - Get population history for a village
export function makeGetPopulationHistoryService(
  repository: PopulationRepository,
): (villageId: number) => Promise<PopulationRecordResponseDto[]> {
  return async (
    villageId: number,
  ): Promise<PopulationRecordResponseDto[]> => {
    return repository.findHistoryByVillageId(villageId);
  };
}

// READ - Get one population record by ID
export function makeGetPopulationRecordByIdService(
  repository: PopulationRepository,
): (id: number) => Promise<PopulationRecordResponseDto | null> {
  return async (
    id: number,
  ): Promise<PopulationRecordResponseDto | null> => {
    return repository.findById(id);
  };
}
// UPDATE - Modify a population record
export function makeUpdatePopulationRecordService(
  repository: PopulationRepository,
): (
  id: number,
  input: UpdatePopulationRecordDto,
  actorId: number,
) => Promise<PopulationRecordResponseDto | null> {
  return async (
    id: number,
    input: UpdatePopulationRecordDto,
    actorId: number,
  ): Promise<PopulationRecordResponseDto | null> => {
    const populationData: UpdatePopulationRecordDto = {
      ...input,
      ...(input.notes !== undefined && {
        notes: input.notes.trim(),
      }),
    };

    return repository.update(id, populationData, actorId);
  };
}