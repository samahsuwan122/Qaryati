export interface VillageValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCreateVillage(input: unknown): VillageValidationResult {
  const errors: string[] = [];

  // The request body must be an object.
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const data = input as Record<string, unknown>;
  const allowedFields = [
    'name_ar', 'name_en', 'name_origin', 'governorate_id',
    'location_description', 'local_administration',
    'latitude', 'longitude', 'elevation', 'land_area',
  ];
  for (const field of Object.keys(data)) {
    if (!allowedFields.includes(field)) errors.push("Request contains an unsupported field.");
  }

  // Validate Arabic name.
  if (typeof data.name_ar !== "string" || data.name_ar.trim() === "") {
    errors.push("name_ar is required.");
  }

  // Validate optional text fields.
  const optionalTextFields = [
    "name_en",
    "name_origin",
    "location_description",
    "local_administration",
  ];

  for (const field of optionalTextFields) {
    const value = data[field];

    if (
      value !== undefined &&
      (typeof value !== "string" || value.trim() === "")
    ) {
      errors.push(`${field} must be a non-empty string.`);
    }
  }

  // Validate governorate ID.
  if (
    typeof data.governorate_id !== "number" ||
    !Number.isInteger(data.governorate_id) ||
    data.governorate_id <= 0 || data.governorate_id > 2147483647
  ) {
    errors.push("governorate_id must be a positive integer.");
  }

  // Validate latitude.
  if (
    data.latitude !== undefined &&
    (typeof data.latitude !== "number" ||
      !Number.isFinite(data.latitude) ||
      data.latitude < -90 ||
      data.latitude > 90)
  ) {
    errors.push("latitude must be between -90 and 90.");
  }

  // Validate longitude.
  if (
    data.longitude !== undefined &&
    (typeof data.longitude !== "number" ||
      !Number.isFinite(data.longitude) ||
      data.longitude < -180 ||
      data.longitude > 180)
  ) {
    errors.push("longitude must be between -180 and 180.");
  }

  if ('elevation' in data && (typeof data.elevation !== 'number' || !Number.isInteger(data.elevation) || data.elevation < -2147483648 || data.elevation > 2147483647)) errors.push('elevation must be a PostgreSQL integer.');
  if ('land_area' in data && (typeof data.land_area !== 'number' || !Number.isFinite(data.land_area) || data.land_area < 0 || data.land_area > 99999999.99 || Math.abs(data.land_area * 100 - Math.round(data.land_area * 100)) > 1e-6)) errors.push('land_area must be nonnegative with at most two decimal places, maximum 99999999.99.');
  return {
    valid: errors.length === 0,
    errors,
  };
}
