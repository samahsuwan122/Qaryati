import { describe, expect, it } from "vitest";
import { geocodeQuerySchema } from "./integrations.schema";

describe("geocodeQuerySchema", () => {
  it("accepts a valid query", () => {
    expect(geocodeQuerySchema.safeParse({ q: "Nablus" }).success).toBe(true);
  });

  it("trims whitespace from the query", () => {
    expect(geocodeQuerySchema.parse({ q: "  Nablus  " })).toEqual({ q: "Nablus" });
  });

  it("rejects a missing query", () => {
    expect(geocodeQuerySchema.safeParse({}).success).toBe(false);
  });

  it("rejects a query shorter than 2 characters", () => {
    expect(geocodeQuerySchema.safeParse({ q: "A" }).success).toBe(false);
  });

  it("rejects a query longer than 200 characters", () => {
    expect(geocodeQuerySchema.safeParse({ q: "A".repeat(201) }).success).toBe(false);
  });

  it("rejects a non-string query", () => {
    expect(geocodeQuerySchema.safeParse({ q: 123 }).success).toBe(false);
  });
});
