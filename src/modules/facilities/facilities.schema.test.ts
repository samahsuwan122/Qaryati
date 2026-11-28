import { describe, expect, it } from "vitest";
import {
  createFacilitySchema,
  listFacilitiesQuerySchema,
  updateFacilitySchema,
} from "./facilities.schema";

describe("createFacilitySchema", () => {
  it("accepts valid data without coordinates", () => {
    expect(createFacilitySchema.safeParse({ name: "Clinic", facility_type: "clinic" }).success).toBe(true);
  });

  it("accepts valid data with both coordinates", () => {
    expect(
      createFacilitySchema.safeParse({
        name: "Clinic",
        facility_type: "clinic",
        latitude: 32.18,
        longitude: 35.32,
      }).success,
    ).toBe(true);
  });

  it("rejects only one coordinate", () => {
    expect(
      createFacilitySchema.safeParse({ name: "Clinic", facility_type: "clinic", latitude: 32.18 }).success,
    ).toBe(false);
  });

  it("rejects out-of-range coordinates", () => {
    expect(
      createFacilitySchema.safeParse({
        name: "Clinic",
        facility_type: "clinic",
        latitude: 200,
        longitude: 35.32,
      }).success,
    ).toBe(false);
  });

  it("rejects an unknown facility type", () => {
    expect(createFacilitySchema.safeParse({ name: "Clinic", facility_type: "mall" }).success).toBe(false);
  });
});

describe("updateFacilitySchema", () => {
  it("rejects an empty update", () => {
    expect(updateFacilitySchema.safeParse({}).success).toBe(false);
  });

  it("accepts a partial update", () => {
    expect(updateFacilitySchema.safeParse({ description: "Renovated in 2020" }).success).toBe(true);
  });
});

describe("listFacilitiesQuerySchema", () => {
  it("applies defaults", () => {
    expect(listFacilitiesQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 10,
      sort_by: "created_at",
      order: "desc",
    });
  });

  it("rejects a limit above 100", () => {
    expect(listFacilitiesQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
  });
});