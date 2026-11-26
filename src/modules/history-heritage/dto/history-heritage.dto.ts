export interface CreateHistoricalEventDto {
  village_id: number;
  title: string;
  description: string;
  event_date?: string | null;
  source_id?: number;
}

export interface UpdateHistoricalEventDto {
  title?: string;
  description?: string;
  event_date?: string | null;
  source_id?: number | null;
}

export interface HistoricalEventResponseDto {
  id: number;
  village_id: number;
  title: string;
  description: string;
  event_date: string | null;
  source_id: number | null;
}

export interface CreateHeritageItemDto {
  village_id: number;
  name: string;
  description: string;
  category: string;
  source_id?: number;
}

export interface UpdateHeritageItemDto {
  name?: string;
  description?: string;
  category?: string;
  source_id?: number | null;
}

export interface HeritageItemResponseDto {
  id: number;
  village_id: number;
  name: string;
  description: string;
  category: string;
  source_id: number | null;
}