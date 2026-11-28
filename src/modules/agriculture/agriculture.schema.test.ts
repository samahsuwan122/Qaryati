
import { describe, expect, it } from "vitest";
import {
  createAgricultureSchema,
  listAgricultureQuerySchema,
  updateAgricultureSchema,
} from "./agriculture.schema";

describe("createAgricultureSchema", () => {
  it("accepts valid data", () => {
    expect(
      createAgricultureSchema.safeParse({ activity_name: "Olives", activity_type: "crop" }).success,
    ).toBe(true);
  });

  it("rejects an unknown activity type", () => {
    expect(
      createAgricultureSchema.safeParse({ activity_name: "Olives", activity_type: "wrong" }).success,
    ).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(
      createAgricultureSchema.safeParse({
        activity_name: "Olives",
        activity_type: "crop",
        village_id: 5,
      }).success,
    ).toBe(false);
  });
});

describe("updateAgricultureSchema", () => {
  it("rejects an empty update", () => {
    expect(updateAgricultureSchema.safeParse({}).success).toBe(false);
  });

  it("accepts a partial update", () => {
    expect(updateAgricultureSchema.safeParse({ description: "Old trees" }).success).toBe(true);
  });
});

describe("listAgricultureQuerySchema", () => {
  it("applies defaults", () => {
    const parsed = listAgricultureQuerySchema.parse({});
    expect(parsed).toMatchObject({ page: 1, limit: 10, sort_by: "created_at", order: "desc" });
  });

  it("rejects a limit above 100", () => {
    expect(listAgricultureQuerySchema.safeParse({ limit: "500" }).success).toBe(false);
  });
});
