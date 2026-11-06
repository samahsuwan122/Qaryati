
export interface UpdateVillageDto {
  name_ar?: string;
  name_en?: string | null;
  name_origin?: string | null;
  administrative_area_id?: number;
  description?: string | null;
  local_administration?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  elevation?: number | null;
  land_area?: number | null;
}
