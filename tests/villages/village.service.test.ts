import test from "node:test";
import assert from "node:assert/strict";

import { makeCreateVillageService } from "../../src/modules/villages/services/village.service";

import type { CreateVillageDto } from "../../src/modules/villages/dto/village.dto";

import type { VillageRepository } from "../../src/modules/villages/repositories/village.repository";
import { missingAdministrativeAreaError } from "../../src/modules/villages/repositories/village.repository";

// Test 1: Normalize text before saving.
test("trims village text fields", async () => {
  const received: CreateVillageDto[] = [];

  const mockRepository: VillageRepository = {
    async administrativeAreaExists() { throw new Error("create must rely on the database foreign key"); },
    async findAll() { return []; },
    async findById() { return null; },
    async findPage(q) { return { data: [], pagination: { ...q, total: 0, totalPages: 0 } }; },
    async update() { return null; },
    async deleteById() { return "not_found"; },
    async create(input) {
      received.push(input);

      return {
        id: 1,
        ...input,
      };
    },
  };

  const createVillage = makeCreateVillageService(mockRepository);

  const result = await createVillage({
    name_ar: "  بيت فوريك  ",
    name_en: "  Beit Furik  ",
    name_origin: "  Example origin  ",
    governorate_id: 1,
    location_description: "  Example location  ",
    local_administration: "  Example council  ",
  }, 7);

  assert.deepEqual(received[0], {
    name_ar: "بيت فوريك",
    name_en: "Beit Furik",
    name_origin: "Example origin",
    governorate_id: 1,
    location_description: "Example location",
    local_administration: "Example council",
  });

  assert.equal(result.id, 1);
  assert.equal(result.name_ar, "بيت فوريك");
});

// Test 2: Optional fields can be omitted.
test("accepts missing optional fields", async () => {
  const received: CreateVillageDto[] = [];

  const mockRepository: VillageRepository = {
    async administrativeAreaExists() { return true; },
    async findAll() { return []; },
    async findById() { return null; },
    async findPage(q) { return { data: [], pagination: { ...q, total: 0, totalPages: 0 } }; },
    async update() { return null; },
    async deleteById() { return "not_found"; },
    async create(input) {
      received.push(input);
      return { id: 2, ...input };
    },
  };

  const createVillage = makeCreateVillageService(mockRepository);

  const result = await createVillage({
    name_ar: "جماعين",
    governorate_id: 1,
  }, 7);

  assert.deepEqual(received[0], {
    name_ar: "جماعين",
    governorate_id: 1,
  });

  assert.equal(result.id, 2);
  assert.equal(result.name_ar, "جماعين");
});

// Test 3: Zero is a valid numeric value.
test("preserves zero coordinates", async () => {
  const mockRepository: VillageRepository = {
    async administrativeAreaExists() { return true; },
    async findAll() { return []; },
    async findById() { return null; },
    async findPage(q) { return { data: [], pagination: { ...q, total: 0, totalPages: 0 } }; },
    async update() { return null; },
    async deleteById() { return "not_found"; },
    async create(input) {
      return { id: 3, ...input };
    },
  };

  const createVillage = makeCreateVillageService(mockRepository);

  const result = await createVillage({
    name_ar: "Test Village",
    governorate_id: 1,
    latitude: 0,
    longitude: 0,
  }, 7);

  assert.equal(result.latitude, 0);
  assert.equal(result.longitude, 0);
});

// Test 4: Repository errors must propagate.
test("propagates repository errors", async () => {
  const mockRepository: VillageRepository = {
    async administrativeAreaExists() { return true; },
    async findAll() { return []; },
    async findById() { return null; },
    async findPage(q) { return { data: [], pagination: { ...q, total: 0, totalPages: 0 } }; },
    async update() { return null; },
    async deleteById() { return "not_found"; },
    async create() {
      throw new Error("Mock database failure");
    },
  };

  const createVillage = makeCreateVillageService(mockRepository);

  await assert.rejects(
    () =>
      createVillage({
        name_ar: "بيت فوريك",
        governorate_id: 1,
      }, 7),
    /Mock database failure/,
  );
});

test("only the named village area foreign key maps to the existing missing-area error", () => {
  const areaViolation = missingAdministrativeAreaError({
    code: "P2003",
    message: "Foreign key constraint violated on the constraint: `Villages_administrative_area_id_fkey`",
  });
  assert.equal(areaViolation?.statusCode, 400);
  assert.equal(areaViolation?.message, "Administrative area does not exist.");

  assert.equal(missingAdministrativeAreaError({
    code: "P2003",
    message: "Foreign key constraint violated on the constraint: `Audit_Logs_user_id_fkey`",
  }), null);
  assert.equal(missingAdministrativeAreaError({ code: "P2003", message: "Foreign key constraint failed." }), null);
  assert.equal(missingAdministrativeAreaError({ code: "P2025", message: "not found" }), null);
});
