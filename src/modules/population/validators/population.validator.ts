export interface PopulationValidationResult {
  valid: boolean;
  errors: string[];
}
export function validateCreatePopulation(
  input: unknown,
): PopulationValidationResult {
  const errors: string[] = [];

  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const data = input as Record<string, unknown>;

  const allowedFields = [
  "village_id",
  "population_count",
  "reference_date",
  "source_id",
  "notes",
];

if (
  typeof data.village_id !== "number" ||
  !Number.isInteger(data.village_id) ||
  data.village_id <= 0
) {
  errors.push("village_id must be a positive integer.");
}

if (
  typeof data.population_count !== "number" ||
  !Number.isInteger(data.population_count) ||
  data.population_count < 0
) {
  errors.push("population_count must be a non-negative integer.");
}

if (
  typeof data.reference_date !== "number" ||
  !Number.isInteger(data.reference_date) ||
  data.reference_date <= 0 ||
  data.reference_date > new Date().getFullYear()
) {
  errors.push("reference_date must be a valid year.");
}

if (
  typeof data.source_id !== "number" ||
  !Number.isInteger(data.source_id) ||
  data.source_id <= 0
) {
  errors.push("source_id must be a positive integer.");
}

if (
  data.notes !== undefined &&
  (typeof data.notes !== "string" || data.notes.trim() === "")
) {
  errors.push("notes must be a non-empty string.");
}

for (const field of Object.keys(data)) {
  if (!allowedFields.includes(field)) {
    errors.push("Request contains an unsupported field.");
  }
}

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateUpdatePopulation(
  input: unknown,
): PopulationValidationResult {
  const errors: string[] = [];

  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const data = input as Record<string, unknown>;

  const allowedFields = [
    "population_count",
    "reference_date",
    "source_id",
    "notes",
  ];

  for (const field of Object.keys(data)) {
    if (!allowedFields.includes(field)) {
      errors.push("Request contains an unsupported field.");
    }
  }

  if (Object.keys(data).length === 0) {
    errors.push("At least one field must be provided.");
  }

  if (
  data.population_count !== undefined &&
  (typeof data.population_count !== "number" ||
    !Number.isInteger(data.population_count) ||
    data.population_count < 0)
) {
  errors.push("population_count must be a non-negative integer.");
}

if (
  data.reference_date !== undefined &&
  (typeof data.reference_date !== "number" ||
    !Number.isInteger(data.reference_date) ||
    data.reference_date <= 0 ||
    data.reference_date > new Date().getFullYear())
) {
  errors.push("reference_date must be a valid year.");
}

if (
  data.source_id !== undefined &&
  (typeof data.source_id !== "number" ||
    !Number.isInteger(data.source_id) ||
    data.source_id <= 0)
) {
  errors.push("source_id must be a positive integer.");
}

if (
  data.notes !== undefined &&
  (typeof data.notes !== "string" || data.notes.trim() === "")
) {
  errors.push("notes must be a non-empty string.");
}

  return {
    valid: errors.length === 0,
    errors,
  };
}
