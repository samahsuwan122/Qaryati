export interface CreateVillageDto {
  name_ar: string;
  name_en?: string;
  name_origin?: string;
  governorate_id: number;
  location_description?: string;
  local_administration?: string;
  latitude?: number;
  longitude?: number;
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
}
