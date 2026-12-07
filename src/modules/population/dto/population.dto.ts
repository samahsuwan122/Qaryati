export interface CreatePopulationRecordDto {
  village_id: number;
  population_count: number;
  reference_date: number;
  source_id: number;
  notes?: string;
}

export interface UpdatePopulationRecordDto {
  population_count?: number;
  reference_date?: number;
  source_id?: number;
  notes?: string;
}

export interface PopulationRecordResponseDto {
  id: number;
  village_id: number;
  population_count: number;
  reference_date: number;
  source_id: number | null;
  notes?: string;
}