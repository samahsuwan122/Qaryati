export interface CreateVillageDto {
  name_ar: string;
  name_en?: string;
  name_origin?: string;
  governorate_id: number;
  location_description?: string;
  local_administration?: string;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  /** Total single-locality land, metric dunums (1 = 1000 m²); not built-up area. */
  land_area?: number;
}

export interface VillageResponseDto {
  id: number;
  name_ar: string;
  name_en?: string;
  name_origin?: string;
  governorate_id: number;
  location_description?: string;
  local_administration?: string;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  /** Total single-locality land, metric dunums (1 = 1000 m²); not built-up area. */
  land_area?: number;
}

// Supported sorting fields
export type VillageSortField = "id" | "name_ar" | "name_en";

// Sorting directions
export type SortOrder = "asc" | "desc";

// Search, filter, sorting, and pagination options
export interface VillageListQueryDto {
  search?: string;
  governorate_id?: number;
  sort: VillageSortField;
  order: SortOrder;
  page: number;
  limit: number;
}

// Response for a list of villages
export interface VillageListResponseDto {
  data: VillageResponseDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
