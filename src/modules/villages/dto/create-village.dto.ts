export interface CreateVillageDto {
  name_ar: string;
  administrative_area_id: number;
  name_en?: string;
  name_origin?: string;
  description?: string;
  local_administration?: string;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  land_area?: number;
}
