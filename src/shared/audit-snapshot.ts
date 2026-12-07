import { Prisma } from "../generated/prisma/client";

type JsonValue = Prisma.InputJsonValue | null;

/** Convert Prisma records into stable, JSON-safe audit snapshots. */
export function toAuditSnapshot(value: object): Prisma.InputJsonObject {
  const convert = (item: unknown): JsonValue => {
    if (item === null || typeof item === "string" || typeof item === "boolean") return item;
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new TypeError("Audit snapshots cannot contain non-finite numbers.");
      return item;
    }
    if (typeof item === "bigint") return item.toString();
    if (item instanceof Date) return item.toISOString();
    if (Array.isArray(item)) return item.map(convert);
    if (typeof item === "object") {
      if (item instanceof Prisma.Decimal) {
        return item.toString();
      }
      const result: Record<string, JsonValue> = {};
      for (const key of Object.keys(item).sort()) {
        const child = (item as Record<string, unknown>)[key];
        if (child === undefined) throw new TypeError(`Audit snapshot field ${key} is undefined.`);
        result[key] = convert(child);
      }
      return result;
    }
    throw new TypeError("Audit snapshots contain an unsupported value.");
  };

  const snapshot = convert(value);
  if (!snapshot || Array.isArray(snapshot) || typeof snapshot !== "object") {
    throw new TypeError("Audit snapshots must be JSON objects.");
  }
  return snapshot as Prisma.InputJsonObject;
}
