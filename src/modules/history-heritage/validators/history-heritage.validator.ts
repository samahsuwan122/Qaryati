export interface HistoryHeritageValidationResult {
  valid: boolean;
  errors: string[];
}

function isObject(input: unknown): input is Record<string, unknown> {
  return (
    typeof input === "object" &&
    input !== null &&
    !Array.isArray(input)
  );
}

function isPositiveInteger(value: unknown): boolean {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
  );
}

function isValidDate(value: unknown): boolean {
  if (typeof value !== "string") {
    return false;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validateText(
  data: Record<string, unknown>,
  field: string,
  errors: string[],
  required: boolean,
): void {
  if (data[field] === undefined && !required) {
    return;
  }

  if (
    typeof data[field] !== "string" ||
    data[field].trim() === ""
  ) {
    errors.push(`${field} must be a non-empty string.`);
  }
}

function validateSourceId(
  value: unknown,
  errors: string[],
  allowNull: boolean,
): void {
  if (value === undefined) {
    return;
  }

  if (allowNull && value === null) {
    return;
  }

  if (!isPositiveInteger(value)) {
    errors.push("source_id must be a positive integer.");
  }
}

function validateEventDate(
  value: unknown,
  errors: string[],
): void {
  if (value === undefined || value === null) {
    return;
  }

  if (!isValidDate(value)) {
    errors.push("event_date must be a valid date in YYYY-MM-DD format.");
  }
}

function validateAllowedFields(
  data: Record<string, unknown>,
  allowedFields: string[],
  errors: string[],
): void {
  for (const field of Object.keys(data)) {
    if (!allowedFields.includes(field)) {
    errors.push("Request contains an unsupported field.");
    }
  }
}

export function validateCreateHistoricalEvent(
  input: unknown,
): HistoryHeritageValidationResult {
  const errors: string[] = [];

  if (!isObject(input)) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const allowedFields = [
    "village_id",
    "title",
    "description",
    "event_date",
    "source_id",
  ];

  validateAllowedFields(input, allowedFields, errors);

  if (!isPositiveInteger(input.village_id)) {
    errors.push("village_id must be a positive integer.");
  }

  validateText(input, "title", errors, true);
  validateText(input, "description", errors, true);
  validateEventDate(input.event_date, errors);
  validateSourceId(input.source_id, errors, false);

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateUpdateHistoricalEvent(
  input: unknown,
): HistoryHeritageValidationResult {
  const errors: string[] = [];

  if (!isObject(input)) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const allowedFields = [
    "title",
    "description",
    "event_date",
    "source_id",
  ];

  validateAllowedFields(input, allowedFields, errors);

  if (Object.keys(input).length === 0) {
    errors.push("At least one field must be provided.");
  }

  validateText(input, "title", errors, false);
  validateText(input, "description", errors, false);
  validateEventDate(input.event_date, errors);
  validateSourceId(input.source_id, errors, true);

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateCreateHeritageItem(
  input: unknown,
): HistoryHeritageValidationResult {
  const errors: string[] = [];

  if (!isObject(input)) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const allowedFields = [
    "village_id",
    "name",
    "description",
    "category",
    "source_id",
  ];

  validateAllowedFields(input, allowedFields, errors);

  if (!isPositiveInteger(input.village_id)) {
    errors.push("village_id must be a positive integer.");
  }

  validateText(input, "name", errors, true);
  validateText(input, "description", errors, true);
  validateText(input, "category", errors, true);
  validateSourceId(input.source_id, errors, false);

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateUpdateHeritageItem(
  input: unknown,
): HistoryHeritageValidationResult {
  const errors: string[] = [];

  if (!isObject(input)) {
    return {
      valid: false,
      errors: ["Request body must be a JSON object."],
    };
  }

  const allowedFields = [
    "name",
    "description",
    "category",
    "source_id",
  ];

  validateAllowedFields(input, allowedFields, errors);

  if (Object.keys(input).length === 0) {
    errors.push("At least one field must be provided.");
  }

  validateText(input, "name", errors, false);
  validateText(input, "description", errors, false);
  validateText(input, "category", errors, false);
  validateSourceId(input.source_id, errors, true);

  return {
    valid: errors.length === 0,
    errors,
  };
}
