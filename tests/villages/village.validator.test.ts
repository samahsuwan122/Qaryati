import test from "node:test";
import assert from "node:assert/strict";

import { validateCreateVillage } from "../../src/modules/villages/validators/village.validator";

// Test 1: Valid village data
test("accepts valid village data", () => {
  const result = validateCreateVillage({
    name_ar: "بيت فوريك",
    name_en: "Beit Furik",
    governorate_id: 1,
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

// Test 2: English name is optional
test("accepts a village without an English name", () => {
  const result = validateCreateVillage({
    name_ar: "بيت فوريك",
    governorate_id: 1,
  });

  assert.equal(result.valid, true);
});

// Test 3: Arabic name is required
test("rejects an empty Arabic name", () => {
  const result = validateCreateVillage({
    name_ar: "",
    governorate_id: 1,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("name_ar is required."));
});

// Test 4: Governorate ID must be positive
test("rejects an invalid governorate ID", () => {
  const result = validateCreateVillage({
    name_ar: "بيت فوريك",
    governorate_id: -1,
  });

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.includes("governorate_id must be a positive integer."),
  );
});

// Test 5: Coordinates must be valid
test("rejects invalid coordinates", () => {
  const result = validateCreateVillage({
    name_ar: "بيت فوريك",
    governorate_id: 1,
    latitude: 100,
    longitude: 200,
  });

  assert.equal(result.valid, false);
  assert.equal(result.errors.length, 2);
});

// Test 6: Optional text must be valid
test("rejects invalid optional text", () => {
  const result = validateCreateVillage({
    name_ar: "بيت فوريك",
    governorate_id: 1,
    name_en: 123,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});

// Test 7: Request body must be an object
test("rejects a null request body", () => {
  const result = validateCreateVillage(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});
