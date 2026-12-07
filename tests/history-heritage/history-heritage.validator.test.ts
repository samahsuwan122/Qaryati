import test from "node:test";
import assert from "node:assert/strict";

import {
  validateCreateHistoricalEvent,
  validateUpdateHistoricalEvent,
  validateCreateHeritageItem,
  validateUpdateHeritageItem,
} from "../../src/modules/history-heritage/validators/history-heritage.validator";

// ==========================================
// TEST DATA
// ==========================================

const validHistoricalEvent = {
  village_id: 1,
  title: "Historical Event",
  description: "Historical event description",
  event_date: "1948-05-15",
  source_id: 1,
};

const validHeritageItem = {
  village_id: 1,
  name: "Traditional Embroidery",
  description: "Traditional Palestinian embroidery",
  category: "Craft",
  source_id: 1,
};

// ==========================================
// CREATE HISTORICAL EVENT TESTS
// ==========================================

test("accepts valid historical event data", () => {
  const result = validateCreateHistoricalEvent(validHistoricalEvent);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts historical event without optional fields", () => {
  const result = validateCreateHistoricalEvent({
    village_id: 1,
    title: "Historical Event",
    description: "Historical event description",
  });

  assert.equal(result.valid, true);
});

test("accepts null event date during creation", () => {
  const result = validateCreateHistoricalEvent({
    ...validHistoricalEvent,
    event_date: null,
  });

  assert.equal(result.valid, true);
});

test("rejects a null historical event request body", () => {
  const result = validateCreateHistoricalEvent(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request body must be a JSON object."));
});

test("rejects an array historical event request body", () => {
  const result = validateCreateHistoricalEvent([]);

  assert.equal(result.valid, false);
});

test("rejects invalid village IDs for historical events", () => {
  for (const village_id of [0, -1, 1.5, "1", null]) {
    const result = validateCreateHistoricalEvent({
      ...validHistoricalEvent,
      village_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("village_id must be a positive integer."));
  }
});

test("requires historical event title and description", () => {
  const result = validateCreateHistoricalEvent({
    village_id: 1,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("title must be a non-empty string."));
  assert.ok(result.errors.includes("description must be a non-empty string."));
});

test("rejects empty or invalid historical event title", () => {
  for (const title of ["", "   ", 123, null]) {
    const result = validateCreateHistoricalEvent({
      ...validHistoricalEvent,
      title,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("title must be a non-empty string."));
  }
});

test("rejects empty or invalid historical event description", () => {
  for (const description of ["", "   ", 123, null]) {
    const result = validateCreateHistoricalEvent({
      ...validHistoricalEvent,
      description,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes("description must be a non-empty string."),
    );
  }
});

test("accepts a valid leap-day event date", () => {
  const result = validateCreateHistoricalEvent({
    ...validHistoricalEvent,
    event_date: "2024-02-29",
  });

  assert.equal(result.valid, true);
});

test("rejects invalid historical event dates", () => {
  for (const event_date of [
    "2025-2-01",
    "2025-02-30",
    "2025/02/01",
    "not-a-date",
    20250515,
  ]) {
    const result = validateCreateHistoricalEvent({
      ...validHistoricalEvent,
      event_date,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes(
        "event_date must be a valid date in YYYY-MM-DD format.",
      ),
    );
  }
});

test("rejects invalid source IDs during historical event creation", () => {
  for (const source_id of [0, -1, 1.5, "1", null]) {
    const result = validateCreateHistoricalEvent({
      ...validHistoricalEvent,
      source_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("source_id must be a positive integer."));
  }
});

test("rejects unknown fields in historical event creation", () => {
  const result = validateCreateHistoricalEvent({
    ...validHistoricalEvent,
    extra_field: "not allowed",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

// ==========================================
// UPDATE HISTORICAL EVENT TESTS
// ==========================================

test("accepts a valid partial historical event update", () => {
  const result = validateUpdateHistoricalEvent({
    title: "Updated Historical Event",
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts null event date and source ID during update", () => {
  const result = validateUpdateHistoricalEvent({
    event_date: null,
    source_id: null,
  });

  assert.equal(result.valid, true);
});

test("rejects an empty historical event update", () => {
  const result = validateUpdateHistoricalEvent({});

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("At least one field must be provided."));
});

test("rejects a null historical event update body", () => {
  const result = validateUpdateHistoricalEvent(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request body must be a JSON object."));
});

test("rejects village_id during historical event update", () => {
  const result = validateUpdateHistoricalEvent({
    village_id: 2,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

test("rejects empty or invalid historical event title during update", () => {
  for (const title of ["", "   ", 123, null]) {
    const result = validateUpdateHistoricalEvent({
      title,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("title must be a non-empty string."));
  }
});

test("rejects empty or invalid historical event description during update", () => {
  for (const description of ["", "   ", 123, null]) {
    const result = validateUpdateHistoricalEvent({
      description,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes("description must be a non-empty string."),
    );
  }
});

test("rejects invalid event dates during update", () => {
  for (const event_date of [
    "2025-2-01",
    "2025-02-30",
    "2025/02/01",
    "not-a-date",
    20250515,
  ]) {
    const result = validateUpdateHistoricalEvent({
      event_date,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes(
        "event_date must be a valid date in YYYY-MM-DD format.",
      ),
    );
  }
});

test("rejects invalid source IDs during historical event update", () => {
  for (const source_id of [0, -1, 1.5, "1"]) {
    const result = validateUpdateHistoricalEvent({
      source_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("source_id must be a positive integer."));
  }
});

test("rejects unknown fields during historical event update", () => {
  const result = validateUpdateHistoricalEvent({
    title: "Updated Event",
    extra_field: "not allowed",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

// ==========================================
// CREATE HERITAGE ITEM TESTS
// ==========================================

test("accepts valid heritage item data", () => {
  const result = validateCreateHeritageItem(validHeritageItem);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts heritage item without optional source ID", () => {
  const { source_id, ...data } = validHeritageItem;

  const result = validateCreateHeritageItem(data);

  assert.equal(result.valid, true);
});

test("rejects a null heritage item request body", () => {
  const result = validateCreateHeritageItem(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request body must be a JSON object."));
});

test("rejects an array heritage item request body", () => {
  const result = validateCreateHeritageItem([]);

  assert.equal(result.valid, false);
});

test("rejects invalid village IDs for heritage items", () => {
  for (const village_id of [0, -1, 1.5, "1", null]) {
    const result = validateCreateHeritageItem({
      ...validHeritageItem,
      village_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("village_id must be a positive integer."));
  }
});

test("requires heritage item name, description, and category", () => {
  const result = validateCreateHeritageItem({
    village_id: 1,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("name must be a non-empty string."));
  assert.ok(result.errors.includes("description must be a non-empty string."));
  assert.ok(result.errors.includes("category must be a non-empty string."));
});

test("rejects empty or invalid heritage item name", () => {
  for (const name of ["", "   ", 123, null]) {
    const result = validateCreateHeritageItem({
      ...validHeritageItem,
      name,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("name must be a non-empty string."));
  }
});

test("rejects empty or invalid heritage item description", () => {
  for (const description of ["", "   ", 123, null]) {
    const result = validateCreateHeritageItem({
      ...validHeritageItem,
      description,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes("description must be a non-empty string."),
    );
  }
});

test("rejects empty or invalid heritage item category", () => {
  for (const category of ["", "   ", 123, null]) {
    const result = validateCreateHeritageItem({
      ...validHeritageItem,
      category,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("category must be a non-empty string."));
  }
});

test("rejects invalid source IDs during heritage item creation", () => {
  for (const source_id of [0, -1, 1.5, "1", null]) {
    const result = validateCreateHeritageItem({
      ...validHeritageItem,
      source_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("source_id must be a positive integer."));
  }
});

test("rejects unknown fields during heritage item creation", () => {
  const result = validateCreateHeritageItem({
    ...validHeritageItem,
    extra_field: "not allowed",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

// ==========================================
// UPDATE HERITAGE ITEM TESTS
// ==========================================

test("accepts a valid partial heritage item update", () => {
  const result = validateUpdateHeritageItem({
    name: "Updated Heritage Item",
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("accepts null source ID during heritage item update", () => {
  const result = validateUpdateHeritageItem({
    source_id: null,
  });

  assert.equal(result.valid, true);
});

test("rejects an empty heritage item update", () => {
  const result = validateUpdateHeritageItem({});

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("At least one field must be provided."));
});

test("rejects a null heritage item update body", () => {
  const result = validateUpdateHeritageItem(null);

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request body must be a JSON object."));
});

test("rejects village_id during heritage item update", () => {
  const result = validateUpdateHeritageItem({
    village_id: 2,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});

test("rejects empty or invalid heritage item name during update", () => {
  for (const name of ["", "   ", 123, null]) {
    const result = validateUpdateHeritageItem({
      name,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("name must be a non-empty string."));
  }
});

test("rejects empty or invalid heritage item description during update", () => {
  for (const description of ["", "   ", 123, null]) {
    const result = validateUpdateHeritageItem({
      description,
    });

    assert.equal(result.valid, false);
    assert.ok(
      result.errors.includes("description must be a non-empty string."),
    );
  }
});

test("rejects empty or invalid heritage item category during update", () => {
  for (const category of ["", "   ", 123, null]) {
    const result = validateUpdateHeritageItem({
      category,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("category must be a non-empty string."));
  }
});

test("rejects invalid source IDs during heritage item update", () => {
  for (const source_id of [0, -1, 1.5, "1"]) {
    const result = validateUpdateHeritageItem({
      source_id,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.includes("source_id must be a positive integer."));
  }
});

test("rejects unknown fields during heritage item update", () => {
  const result = validateUpdateHeritageItem({
    name: "Updated Item",
    extra_field: "not allowed",
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Request contains an unsupported field."));
});
