import test from "node:test";
import assert from "node:assert/strict";

import {
  validateCreatePopulation,
  validateUpdatePopulation,
} from "../../src/modules/population/validators/population.validator";

const currentYear = new Date().getFullYear();

const validCreateData = {
  village_id: 1,
  population_count: 5000,
  reference_date: currentYear,
  source_id: 1,
  notes: "Population statistics",
};

// ==========================================
// CREATE POPULATION TESTS
// ==========================================

test("accepts valid population data", () => {
  const result = validateCreatePopulation(validCreateData);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts zero population count", () => {
  const result = validateCreatePopulation({
    ...validCreateData,
    population_count: 0,
  });

  assert.equal(result.valid, true);
});

test("accepts population data without optional notes", () => {
  const { notes, ...data } = validCreateData;

  const result = validateCreatePopulation(data);

  assert.equal(result.valid, true);
});

test("rejects a null request body", () => {
  const result = validateCreatePopulation(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request body must be a JSON object."));
});

test("rejects an array request body", () => {
  const result = validateCreatePopulation([]);

  assert.equal(result.valid, false);
});

test("rejects missing required fields", () => {
  const result = validateCreatePopulation({});

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("village_id must be a positive integer."));
  assert.ok(
    result.errors.includes("population_count must be a non-negative integer."),
  );
  assert.ok(result.errors.includes("reference_date must be a valid year."));
  assert.ok(result.errors.includes("source_id must be a positive integer."));
});

test("rejects an invalid village ID", () => {
  for (const village_id of [0, -1, 1.5, "1"]) {
    const result = validateCreatePopulation({
      ...validCreateData,
      village_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("village_id must be a positive integer."));
  }
});

test("rejects a negative or non-integer population count", () => {
  for (const population_count of [-1, 1.5, "500", null]) {
    const result = validateCreatePopulation({
      ...validCreateData,
      population_count,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes(
        "population_count must be a non-negative integer.",
      ),
    );
  }
});

test("rejects an invalid reference year", () => {
  for (const reference_date of [0, -1, currentYear + 1, 2020.5, "2020"]) {
    const result = validateCreatePopulation({
      ...validCreateData,
      reference_date,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("reference_date must be a valid year."));
  }
});

test("rejects an invalid source ID", () => {
  for (const source_id of [0, -1, 1.5, "1", null]) {
    const result = validateCreatePopulation({
      ...validCreateData,
      source_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("source_id must be a positive integer."));
  }
});

test("rejects empty or invalid notes", () => {
  for (const notes of ["", "   ", 123, null]) {
    const result = validateCreatePopulation({
      ...validCreateData,
      notes,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("notes must be a non-empty string."));
  }
});

test("rejects unknown fields", () => {
  const result = validateCreatePopulation({
    ...validCreateData,
    extra_field: "not allowed",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

// ==========================================
// UPDATE POPULATION TESTS
// ==========================================

test("accepts a valid partial population update", () => {
  const result = validateUpdatePopulation({
    population_count: 6000,
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts a valid update with multiple fields", () => {
  const result = validateUpdatePopulation({
    population_count: 6000,
    reference_date: currentYear,
    source_id: 2,
    notes: "Updated population statistics",
  });

  assert.equal(result.valid, true);
});

test("accepts zero population count during update", () => {
  const result = validateUpdatePopulation({
    population_count: 0,
  });

  assert.equal(result.valid, true);
});

test("rejects an empty update object", () => {
  const result = validateUpdatePopulation({});

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("At least one field must be provided."));
});

test("rejects a null update body", () => {
  const result = validateUpdatePopulation(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request body must be a JSON object."));
});

test("rejects village_id during update", () => {
  const result = validateUpdatePopulation({
    village_id: 2,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

test("rejects an invalid population count during update", () => {
  for (const population_count of [-1, 1.5, "500", null]) {
    const result = validateUpdatePopulation({
      population_count,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes(
        "population_count must be a non-negative integer.",
      ),
    );
  }
});

test("rejects an invalid reference year during update", () => {
  for (const reference_date of [0, -1, currentYear + 1, 2020.5, "2020"]) {
    const result = validateUpdatePopulation({
      reference_date,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("reference_date must be a valid year."));
  }
});

test("rejects an invalid source ID during update", () => {
  for (const source_id of [0, -1, 1.5, "1", null]) {
    const result = validateUpdatePopulation({
      source_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("source_id must be a positive integer."));
  }
});

test("rejects empty or invalid notes during update", () => {
  for (const notes of ["", "   ", 123, null]) {
    const result = validateUpdatePopulation({
      notes,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("notes must be a non-empty string."));
  }
});

test("rejects unknown fields during update", () => {
  const result = validateUpdatePopulation({
    population_count: 6000,
    extra_field: "not allowed",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});
