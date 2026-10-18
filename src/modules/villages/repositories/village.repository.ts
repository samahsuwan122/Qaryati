import type { CreateVillageDto, VillageResponseDto } from "../dto/village.dto";

export interface VillageRepository {
  create(input: CreateVillageDto): Promise<VillageResponseDto>;
}
