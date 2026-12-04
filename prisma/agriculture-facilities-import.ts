import {
  createAgricultureSchema,
} from "../src/modules/agriculture/agriculture.schema";
import {
  createFacilitySchema,
} from "../src/modules/facilities/facilities.schema";

type JsonObject = Record<string, unknown>;

export interface ImportSource {
  title: string;
  publisher?: string | null;
  source_url: string;
  publication_date?: string | null;
  accessed_at?: string | null;
  notes?: string | null;
}

export interface ImportAgriculture {
  village_ar: string;
  village_en: string;
  activity_name: string;
  activity_type: string;
  description?: string;
  source_url: string;
}

export interface ImportFacility {
  village_ar: string;
  village_en: string;
  name: string;
  facility_type: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  source_url: string;
}

export interface AgricultureFacilitiesExport {
  version: 1;
  sources: ImportSource[];
  agriculture: ImportAgriculture[];
  facilities: ImportFacility[];
}

export interface VillageCandidate {
  id: number;
  name_ar: string;
  name_en: string | null;
}

export interface ExistingSource {
  id: number;
  title: string;
  publisher: string | null;
  source_url: string | null;
  publication_date: Date | null;
  accessed_at: Date | null;
  notes: string | null;
}

export interface ExistingAgriculture {
  id: number;
  village_id: number;
  activity_name: string;
  activity_type: string;
  description: string | null;
  source_url: string | null;
}

export interface ExistingFacility {
  id: number;
  village_id: number;
  name: string;
  facility_type: string;
  description: string | null;
  latitude: number | null;
  longitude: number | null;
  source_url: string | null;
}

export interface ImportTransaction {
  prepare(mode: "dry-run" | "apply"): Promise<void>;
  findVillages(englishNames: string[], arabicNames: string[]): Promise<VillageCandidate[]>;
  findSourcesByUrl(sourceUrl: string): Promise<ExistingSource[]>;
  createSource(data: SourceCreateData): Promise<ExistingSource>;
  findAgricultureByIdentity(villageId: number, activityName: string): Promise<ExistingAgriculture[]>;
  createAgriculture(data: AgricultureCreateData): Promise<unknown>;
  findFacilityByIdentity(villageId: number, name: string): Promise<ExistingFacility[]>;
  createFacility(data: FacilityCreateData): Promise<unknown>;
}

export interface AdvisoryLockExecutor {
  $executeRaw(query: TemplateStringsArray, ...values: number[]): Promise<number>;
}

export async function acquireImportAdvisoryLock(
  tx: AdvisoryLockExecutor,
  lockClass: number,
  lockObject: number,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockClass}::integer, ${lockObject}::integer)`;
}

export type ImportStage =
  | "validate input"
  | "prepare / advisory lock"
  | "resolve villages"
  | "resolve sources"
  | "resolve records"
  | "create sources"
  | "create agriculture"
  | "create facilities"
  | "transaction";

const importFailureStages = new WeakMap<object, ImportStage>();

function stageFailure(error: unknown, stage: ImportStage): void {
  if ((typeof error === "object" && error !== null) || typeof error === "function") {
    const errorObject = error as object;
    if (!importFailureStages.has(errorObject)) importFailureStages.set(errorObject, stage);
  }
}

function failureStage(error: unknown): ImportStage | undefined {
  if ((typeof error === "object" && error !== null) || typeof error === "function") {
    return importFailureStages.get(error as object);
  }
  return undefined;
}

async function runStage<T>(stage: ImportStage, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    stageFailure(error, stage);
    throw error;
  }
}

export interface SourceCreateData {
  title: string;
  publisher?: string | null;
  source_url: string;
  publication_date?: Date | null;
  accessed_at?: Date | null;
  notes?: string | null;
}

export interface AgricultureCreateData {
  village_id: number;
  activity_name: string;
  activity_type: string;
  description?: string;
  source_id: number;
}

export interface FacilityCreateData {
  village_id: number;
  name: string;
  facility_type: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  source_id: number;
}

export interface ImportReport {
  mode: "dry-run" | "apply";
  writesWillOccur: boolean;
  sourcesToCreate: number;
  sourcesReused: number;
  agricultureToCreate: number;
  agricultureSkipped: number;
  facilitiesToCreate: number;
  facilitiesSkipped: number;
  conflicts: ImportConflict[];
  applyBlocked: boolean;
  auditLogsWritten: 0;
  auditLogging: "not written: no actor supplied";
  writeCoordination: "Pause API writes during apply; the advisory lock serializes only cooperating importer runs.";
}

export interface ImportConflict {
  kind: "source" | "agriculture" | "facility";
  recordIndex: number;
  village?: string;
  identity: string;
  reason: string;
  fieldDifferences?: SourceMetadataDifference[];
}

export interface SourceMetadataDifference {
  field: "title" | "publisher" | "publication_date" | "accessed_at" | "notes";
  importedValue: string | null | "not provided";
  databaseValue: string | null;
}

interface ResolvedSource {
  input: ImportSource;
  existing?: ExistingSource;
  compatible: boolean;
}

interface ResolvedAgriculture {
  input: ImportAgriculture;
  villageId: number;
  source: ResolvedSource;
  create: boolean;
  conflict?: boolean;
}

interface ResolvedFacility {
  input: ImportFacility;
  villageId: number;
  source: ResolvedSource;
  create: boolean;
  conflict?: boolean;
}

interface VillageIdentity {
  canonicalName: string;
  acceptedEnglishNames: string[];
  arabicName: string;
}

const VILLAGE_IDENTITIES: Record<string, VillageIdentity> = {
  Huwara: {
    canonicalName: "Huwwara",
    acceptedEnglishNames: ["Huwwara", "Huwara"],
    arabicName: "حوارة",
  },
  Huwwara: {
    canonicalName: "Huwwara",
    acceptedEnglishNames: ["Huwwara", "Huwara"],
    arabicName: "حوارة",
  },
  "Jamma'in": {
    canonicalName: "Jamma'in",
    acceptedEnglishNames: ["Jamma'in"],
    arabicName: "جماعين",
  },
};

const SOURCE_KEYS = new Set([
  "title", "publisher", "source_url", "publication_date", "accessed_at", "notes",
]);
const AGRICULTURE_KEYS = new Set([
  "village_ar", "village_en", "activity_name", "activity_type", "description", "source_url",
]);
const FACILITY_KEYS = new Set([
  "village_ar", "village_en", "name", "facility_type", "description", "latitude", "longitude", "source_url",
]);

function object(value: unknown, label: string): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as JsonObject;
}

function exactKeys(row: JsonObject, keys: Set<string>, label: string): void {
  const unexpected = Object.keys(row).filter((key) => !keys.has(key));
  if (unexpected.length) throw new Error(`${label} contains unsupported fields.`);
}

function text(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
}

function optionalNullableText(row: JsonObject, key: string, label: string): string | null | undefined {
  const value = row[key];
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw new Error(`${label}.${key} must be a string or null.`);
  return value;
}

function optionalText(row: JsonObject, key: string, label: string): string | undefined {
  const value = row[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new Error(`${label}.${key} must be a string.`);
  return value;
}

function validCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validDateTime(value: string): boolean {
  return validCalendarDate(value.slice(0, 10))
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})?$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function parseSource(rowValue: unknown, index: number): ImportSource {
  const label = `sources[${index}]`;
  const row = object(rowValue, label);
  exactKeys(row, SOURCE_KEYS, label);
  const publicationDate = optionalNullableText(row, "publication_date", label);
  const accessedAt = optionalNullableText(row, "accessed_at", label);
  if (publicationDate && !validCalendarDate(publicationDate)) {
    throw new Error(`${label}.publication_date must be a valid YYYY-MM-DD date or null.`);
  }
  if (accessedAt && !validDateTime(accessedAt)) {
    throw new Error(`${label}.accessed_at must be a valid timestamp or null.`);
  }
  return {
    title: text(row.title, `${label}.title`),
    publisher: optionalNullableText(row, "publisher", label),
    source_url: text(row.source_url, `${label}.source_url`),
    publication_date: publicationDate,
    accessed_at: accessedAt,
    notes: optionalNullableText(row, "notes", label),
  };
}

function sourceUrlExists(url: string, sources: ImportSource[]): boolean {
  return sources.some((source) => source.source_url === url);
}

function parseAgriculture(rowValue: unknown, index: number, sources: ImportSource[]): ImportAgriculture {
  const label = `agriculture[${index}]`;
  const row = object(rowValue, label);
  exactKeys(row, AGRICULTURE_KEYS, label);
  const item: ImportAgriculture = {
    village_ar: text(row.village_ar, `${label}.village_ar`),
    village_en: text(row.village_en, `${label}.village_en`),
    activity_name: text(row.activity_name, `${label}.activity_name`),
    activity_type: text(row.activity_type, `${label}.activity_type`),
    description: optionalText(row, "description", label),
    source_url: text(row.source_url, `${label}.source_url`),
  };
  if (!sourceUrlExists(item.source_url, sources)) throw new Error(`${label} references an undefined source URL.`);

  // Validate the API's strict body shape after removing import-only metadata.
  const parsed = createAgricultureSchema.safeParse({
    activity_name: item.activity_name,
    activity_type: item.activity_type,
    ...(item.description !== undefined ? { description: item.description } : {}),
  });
  if (!parsed.success) throw new Error(`${label} does not satisfy the Agriculture validator.`);
  return item;
}

function optionalCoordinate(row: JsonObject, key: string, label: string): number | undefined {
  const value = row[key];
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label}.${key} must be a finite number.`);
  }
  return value;
}

function parseFacility(rowValue: unknown, index: number, sources: ImportSource[]): ImportFacility {
  const label = `facilities[${index}]`;
  const row = object(rowValue, label);
  exactKeys(row, FACILITY_KEYS, label);
  const item: ImportFacility = {
    village_ar: text(row.village_ar, `${label}.village_ar`),
    village_en: text(row.village_en, `${label}.village_en`),
    name: text(row.name, `${label}.name`),
    facility_type: text(row.facility_type, `${label}.facility_type`),
    description: optionalText(row, "description", label),
    latitude: optionalCoordinate(row, "latitude", label),
    longitude: optionalCoordinate(row, "longitude", label),
    source_url: text(row.source_url, `${label}.source_url`),
  };
  if (!sourceUrlExists(item.source_url, sources)) throw new Error(`${label} references an undefined source URL.`);

  const parsed = createFacilitySchema.safeParse({
    name: item.name,
    facility_type: item.facility_type,
    ...(item.description !== undefined ? { description: item.description } : {}),
    ...(item.latitude !== undefined ? { latitude: item.latitude } : {}),
    ...(item.longitude !== undefined ? { longitude: item.longitude } : {}),
  });
  if (!parsed.success) throw new Error(`${label} does not satisfy the Facility validator.`);
  return item;
}

export function parseImportData(value: unknown): AgricultureFacilitiesExport {
  const root = object(value, "Import file");
  if (root.version !== 1 || !Array.isArray(root.sources) || !Array.isArray(root.agriculture) || !Array.isArray(root.facilities)) {
    throw new Error("Import file must contain version 1 and Sources, Agriculture, and Facilities arrays.");
  }
  const sources = root.sources.map(parseSource);
  if (new Set(sources.map((source) => source.source_url)).size !== sources.length) {
    throw new Error("Import file contains duplicate source URLs.");
  }
  const agriculture = root.agriculture.map((row, index) => parseAgriculture(row, index, sources));
  const facilities = root.facilities.map((row, index) => parseFacility(row, index, sources));

  for (const row of [...agriculture, ...facilities]) {
    const identity = VILLAGE_IDENTITIES[row.village_en];
    if (!identity || row.village_ar !== identity.arabicName) {
      throw new Error("Import file contains an unsupported or inconsistent village name.");
    }
  }

  return { version: 1, sources, agriculture, facilities };
}

export function parseImportMode(args: string[]): "dry-run" | "apply" {
  if (args.length === 0) return "dry-run";
  if (args.length === 1 && args[0] === "--apply") return "apply";
  if (args.length === 1 && args[0] === "--dry-run") return "dry-run";
  throw new Error("Usage: npm run import:agriculture-facilities [-- --apply|--dry-run]. Default is dry-run.");
}

function dbDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  // A date/time without an offset is kept as the same wall-clock value. No timezone is added to source data.
  const normalized = value.includes("T") && !/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? `${value}Z` : value;
  return new Date(normalized);
}

function sourceCreateData(source: ImportSource): SourceCreateData {
  return {
    title: source.title,
    ...(source.publisher !== undefined ? { publisher: source.publisher } : {}),
    source_url: source.source_url,
    ...(source.publication_date !== undefined ? { publication_date: dbDate(source.publication_date) } : {}),
    ...(source.accessed_at !== undefined ? { accessed_at: dbDate(source.accessed_at) } : {}),
    ...(source.notes !== undefined ? { notes: source.notes } : {}),
  };
}

function sameOptionalDate(actual: Date | null, expected: string | null | undefined, dateOnly: boolean): boolean {
  if (expected === undefined) return true;
  if (expected === null) return actual === null;
  if (actual === null) return false;
  const expectedDate = dbDate(expected);
  if (!expectedDate) return false;
  return dateOnly
    ? actual.toISOString().slice(0, 10) === expected.slice(0, 10)
    : actual.getTime() === expectedDate.getTime();
}

function dateForReport(value: Date | null, dateOnly: boolean): string | null {
  if (value === null) return null;
  return dateOnly ? value.toISOString().slice(0, 10) : value.toISOString();
}

function sourceMetadataDifferences(actual: ExistingSource, expected: ImportSource): SourceMetadataDifference[] {
  const differences: SourceMetadataDifference[] = [];
  if (actual.title !== expected.title) {
    differences.push({ field: "title", importedValue: expected.title, databaseValue: actual.title });
  }
  if (expected.publisher !== undefined && actual.publisher !== expected.publisher) {
    differences.push({ field: "publisher", importedValue: expected.publisher, databaseValue: actual.publisher });
  }
  if (!sameOptionalDate(actual.publication_date, expected.publication_date, true)) {
    differences.push({
      field: "publication_date",
      importedValue: expected.publication_date === undefined ? "not provided" : expected.publication_date,
      databaseValue: dateForReport(actual.publication_date, true),
    });
  }
  if (!sameOptionalDate(actual.accessed_at, expected.accessed_at, false)) {
    differences.push({
      field: "accessed_at",
      importedValue: expected.accessed_at === undefined ? "not provided" : expected.accessed_at,
      databaseValue: dateForReport(actual.accessed_at, false),
    });
  }
  if (expected.notes !== undefined && actual.notes !== expected.notes) {
    differences.push({ field: "notes", importedValue: expected.notes, databaseValue: actual.notes });
  }
  return differences;
}

function identityForVillage(name: string): VillageIdentity {
  const identity = VILLAGE_IDENTITIES[name];
  if (!identity) throw new Error("Import file contains an unsupported village.");
  return identity;
}

async function resolveVillages(
  tx: ImportTransaction,
  data: AgricultureFacilitiesExport,
): Promise<Map<string, number>> {
  const importedNames = [...new Set([...data.agriculture, ...data.facilities].map((row) => row.village_en))];
  const identities = importedNames.map((name) => identityForVillage(name));
  const candidates = await tx.findVillages(
    [...new Set(identities.flatMap((identity) => identity.acceptedEnglishNames))],
    [...new Set(identities.map((identity) => identity.arabicName))],
  );
  const resolved = new Map<string, number>();
  for (const identity of identities) {
    const englishIds = [...new Set(candidates
      .filter((candidate) => identity.acceptedEnglishNames.includes(candidate.name_en ?? ""))
      .map((candidate) => candidate.id))];
    const arabicIds = [...new Set(candidates
      .filter((candidate) => candidate.name_ar === identity.arabicName)
      .map((candidate) => candidate.id))];
    if (englishIds.length !== 1 || arabicIds.length !== 1) {
      const condition = englishIds.length === 0 || arabicIds.length === 0 ? "Missing" : "Ambiguous";
      throw new Error(`${condition} database village match for canonical pilot village ${identity.canonicalName}; both names must resolve uniquely.`);
    }
    if (englishIds[0] !== arabicIds[0]) {
      throw new Error(`English and Arabic names resolve to different database villages for canonical pilot village ${identity.canonicalName}.`);
    }
    resolved.set(identity.canonicalName, englishIds[0]);
  }
  return resolved;
}

function assertSourceMatches(actual: ExistingSource[]): ExistingSource | undefined {
  if (actual.length > 1) throw new Error("Multiple database Sources match one source_url; refusing to choose an ID.");
  if (actual.length === 0) return undefined;
  return actual[0];
}

function sameAgriculture(actual: ExistingAgriculture, row: ImportAgriculture, sourceUrl: string): boolean {
  return actual.activity_name === row.activity_name
    && actual.activity_type === row.activity_type
    && actual.description === (row.description ?? null)
    && actual.source_url === sourceUrl;
}

function sameFacility(actual: ExistingFacility, row: ImportFacility, sourceUrl: string): boolean {
  return actual.name === row.name
    && actual.facility_type === row.facility_type
    && actual.description === (row.description ?? null)
    && actual.latitude === (row.latitude ?? null)
    && actual.longitude === (row.longitude ?? null)
    && actual.source_url === sourceUrl;
}

export async function importWithinTransaction(
  tx: ImportTransaction,
  data: AgricultureFacilitiesExport,
  mode: "dry-run" | "apply",
): Promise<ImportReport> {
  await runStage("prepare / advisory lock", () => tx.prepare(mode));
  const villageIds = await runStage("resolve villages", () => resolveVillages(tx, data));
  const conflicts: ImportConflict[] = [];

  const resolvedSources = await runStage("resolve sources", async () => {
    const result: ResolvedSource[] = [];
    for (let index = 0; index < data.sources.length; index += 1) {
      const source = data.sources[index];
      const existing = assertSourceMatches(await tx.findSourcesByUrl(source.source_url));
      const fieldDifferences = existing ? sourceMetadataDifferences(existing, source) : [];
      const compatible = !existing || fieldDifferences.length === 0;
      if (existing && !compatible) {
        conflicts.push({
          kind: "source",
          recordIndex: index,
          identity: source.source_url,
          reason: "Existing source_url has different metadata; source will not be overwritten.",
          fieldDifferences,
        });
      }
      result.push({ input: source, existing, compatible });
    }
    return result;
  });
  const sourceByUrl = new Map(resolvedSources.map((source) => [source.input.source_url, source]));

  const duplicateAgriculture = duplicateInputIndexes(data.agriculture, (row) => {
    const villageId = villageIds.get(identityForVillage(row.village_en).canonicalName)!;
    return `${villageId}|${identityName(row.activity_name)}`;
  });
  const duplicateFacilities = duplicateInputIndexes(data.facilities, (row) => {
    const villageId = villageIds.get(identityForVillage(row.village_en).canonicalName)!;
    return `${villageId}|${identityName(row.name)}`;
  });

  const { resolvedAgriculture, resolvedFacilities } = await runStage("resolve records", async () => {
    const agricultureRows: ResolvedAgriculture[] = [];
    for (let index = 0; index < data.agriculture.length; index += 1) {
      const row = data.agriculture[index];
      const villageId = villageIds.get(identityForVillage(row.village_en).canonicalName)!;
      const source = sourceByUrl.get(row.source_url)!;
      if (!source.compatible) {
        conflicts.push({ kind: "agriculture", recordIndex: index, village: identityForVillage(row.village_en).canonicalName, identity: row.activity_name, reason: "Referenced source has conflicting metadata." });
        agricultureRows.push({ input: row, villageId, source, create: false, conflict: true });
        continue;
      }
      if (duplicateAgriculture.has(index)) {
        conflicts.push({ kind: "agriculture", recordIndex: index, village: identityForVillage(row.village_en).canonicalName, identity: row.activity_name, reason: "Duplicate identity in import after resolving the canonical village." });
        agricultureRows.push({ input: row, villageId, source, create: false, conflict: true });
        continue;
      }
      const matches = await tx.findAgricultureByIdentity(villageId, row.activity_name.trim());
      if (matches.length > 1) throw new Error("Multiple Agriculture records share an import identity; refusing to choose one.");
      const existing = matches[0];
      if (existing && !sameAgriculture(existing, row, row.source_url)) {
        conflicts.push({ kind: "agriculture", recordIndex: index, village: identityForVillage(row.village_en).canonicalName, identity: row.activity_name, reason: "Existing identity has different data." });
        agricultureRows.push({ input: row, villageId, source, create: false, conflict: true });
        continue;
      }
      agricultureRows.push({ input: row, villageId, source, create: !existing });
    }

    const facilityRows: ResolvedFacility[] = [];
    for (let index = 0; index < data.facilities.length; index += 1) {
      const row = data.facilities[index];
      const villageId = villageIds.get(identityForVillage(row.village_en).canonicalName)!;
      const source = sourceByUrl.get(row.source_url)!;
      if (!source.compatible) {
        conflicts.push({ kind: "facility", recordIndex: index, village: identityForVillage(row.village_en).canonicalName, identity: row.name, reason: "Referenced source has conflicting metadata." });
        facilityRows.push({ input: row, villageId, source, create: false, conflict: true });
        continue;
      }
      if (duplicateFacilities.has(index)) {
        conflicts.push({ kind: "facility", recordIndex: index, village: identityForVillage(row.village_en).canonicalName, identity: row.name, reason: "Duplicate identity in import after resolving the canonical village." });
        facilityRows.push({ input: row, villageId, source, create: false, conflict: true });
        continue;
      }
      const matches = await tx.findFacilityByIdentity(villageId, row.name.trim());
      if (matches.length > 1) throw new Error("Multiple Facilities records share an import identity; refusing to choose one.");
      const existing = matches[0];
      if (existing && !sameFacility(existing, row, row.source_url)) {
        conflicts.push({ kind: "facility", recordIndex: index, village: identityForVillage(row.village_en).canonicalName, identity: row.name, reason: "Existing identity has different data." });
        facilityRows.push({ input: row, villageId, source, create: false, conflict: true });
        continue;
      }
      facilityRows.push({ input: row, villageId, source, create: !existing });
    }
    return { resolvedAgriculture: agricultureRows, resolvedFacilities: facilityRows };
  });

  const sourcesToCreate = resolvedSources.filter((source) => !source.existing).length;
  const agricultureToCreate = resolvedAgriculture.filter((row) => row.create).length;
  const facilitiesToCreate = resolvedFacilities.filter((row) => row.create).length;
  const report: ImportReport = {
    mode,
    writesWillOccur: mode === "apply" && conflicts.length === 0,
    sourcesToCreate,
    sourcesReused: resolvedSources.filter((source) => source.existing && source.compatible).length,
    agricultureToCreate,
    agricultureSkipped: resolvedAgriculture.filter((row) => !row.create && !row.conflict).length,
    facilitiesToCreate,
    facilitiesSkipped: resolvedFacilities.filter((row) => !row.create && !row.conflict).length,
    conflicts,
    applyBlocked: conflicts.length > 0,
    auditLogsWritten: 0,
    auditLogging: "not written: no actor supplied",
    writeCoordination: "Pause API writes during apply; the advisory lock serializes only cooperating importer runs.",
  };
  if (mode === "dry-run" || report.applyBlocked) return report;

  await runStage("create sources", async () => {
    for (const source of resolvedSources) {
      if (!source.existing) source.existing = await tx.createSource(sourceCreateData(source.input));
    }
  });
  await runStage("create agriculture", async () => {
    for (const row of resolvedAgriculture) {
      if (!row.create) continue;
      const sourceId = row.source.existing?.id;
      if (sourceId === undefined) throw new Error("Resolved Agriculture source ID is missing.");
      await tx.createAgriculture({
        village_id: row.villageId,
        activity_name: row.input.activity_name,
        activity_type: row.input.activity_type,
        ...(row.input.description !== undefined ? { description: row.input.description } : {}),
        source_id: sourceId,
      });
    }
  });
  await runStage("create facilities", async () => {
    for (const row of resolvedFacilities) {
      if (!row.create) continue;
      const sourceId = row.source.existing?.id;
      if (sourceId === undefined) throw new Error("Resolved Facility source ID is missing.");
      await tx.createFacility({
        village_id: row.villageId,
        name: row.input.name,
        facility_type: row.input.facility_type,
        ...(row.input.description !== undefined ? { description: row.input.description } : {}),
        ...(row.input.latitude !== undefined ? { latitude: row.input.latitude } : {}),
        ...(row.input.longitude !== undefined ? { longitude: row.input.longitude } : {}),
        source_id: sourceId,
      });
    }
  });
  return report;
}

function identityName(value: string): string {
  return value.trim().toLocaleLowerCase("en-US");
}

function duplicateInputIndexes<T>(rows: T[], identity: (row: T) => string): Set<number> {
  const seen = new Set<string>();
  const duplicates = new Set<number>();
  rows.forEach((row, index) => {
    const key = identity(row);
    if (seen.has(key)) duplicates.add(index);
    else seen.add(key);
  });
  return duplicates;
}

export async function importDataset(
  transaction: (work: (tx: ImportTransaction) => Promise<ImportReport>) => Promise<ImportReport>,
  input: unknown,
  mode: "dry-run" | "apply",
): Promise<ImportReport> {
  const data = await runStage("validate input", async () => parseImportData(input));
  return runStage("transaction", () => transaction((tx) => importWithinTransaction(tx, data, mode)));
}

export interface ImportFailureDiagnostic {
  stage: ImportStage;
  errorType: string;
  prismaCode: string | null;
  sqlState: string | null;
  message: string;
}

function errorChain(error: unknown): unknown[] {
  const chain: unknown[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    chain.push(current);
    current = (current as { cause?: unknown }).cause;
  }
  return chain;
}

function codeFrom(chain: unknown[], keys: string[], pattern: RegExp): string | null {
  for (const item of chain) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && pattern.test(value)) return value;
      if (value && typeof value === "object") {
        const nested = (value as Record<string, unknown>).code;
        if (typeof nested === "string" && pattern.test(nested)) return nested;
      }
    }
  }
  return null;
}

function metadataMessagesFrom(chain: unknown[]): string[] {
  const messages: string[] = [];
  for (const item of chain) {
    if (!item || typeof item !== "object") continue;
    const meta = (item as Record<string, unknown>).meta;
    if (!meta || typeof meta !== "object") continue;
    const message = (meta as Record<string, unknown>).message;
    if (typeof message === "string") messages.push(message);
  }
  return messages;
}

function safeErrorType(error: unknown): string {
  if (error && typeof error === "object") {
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string" && /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(name)) return name;
  }
  return "Error";
}

function safePostgresMessage(sqlState: string | null, metadataMessages: string[]): string | null {
  if (sqlState) {
    const knownMessages: Record<string, string> = {
      "23503": "PostgreSQL foreign key constraint violation.",
      "23505": "PostgreSQL unique constraint violation.",
      "42501": "PostgreSQL permission denied.",
      "42601": "PostgreSQL syntax error.",
      "42804": "PostgreSQL data type mismatch.",
      "42883": "PostgreSQL function or operator not found.",
      "55P03": "PostgreSQL lock unavailable.",
      "57014": "PostgreSQL query canceled or timed out.",
    };
    return `${knownMessages[sqlState] ?? "PostgreSQL error"} (SQLSTATE ${sqlState}).`;
  }

  const safePatterns: Array<[RegExp, string]> = [
    [/permission denied/i, "PostgreSQL permission denied."],
    [/function .* does not exist|operator does not exist/i, "PostgreSQL function or operator not found."],
    [/syntax error/i, "PostgreSQL syntax error."],
    [/invalid input syntax/i, "PostgreSQL invalid input syntax."],
    [/statement timeout|lock timeout/i, "PostgreSQL query timed out."],
    [/deadlock detected/i, "PostgreSQL deadlock detected."],
  ];
  for (const message of metadataMessages) {
    const match = safePatterns.find(([pattern]) => pattern.test(message));
    if (match) return match[1];
  }
  return null;
}

function safeMessage(error: unknown, sqlState: string | null, metadataMessages: string[]): string {
  const raw = error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
    ? (error as { message: string }).message.split(/\r?\n/, 1)[0]
    : "";
  // Only expose static, value-free importer and database message classes. Unknown messages may embed row data.
  const safeImportPatterns = [
    /^Import file (?:is missing or unreadable|is not valid JSON|must contain version 1 and Sources, Agriculture, and Facilities arrays\.)$/,
    /^(?:sources|agriculture|facilities)\[\d+\]\.[a-z_]+ (?:must be .+|contains unsupported fields\.|references an undefined source URL\.|does not satisfy the (?:Agriculture|Facility) validator\.)$/,
    /^Multiple database Sources match one source_url; refusing to choose an ID\.$/,
    /^(?:Missing|Ambiguous) database village match for canonical pilot village (?:Huwwara|Jamma'in); both names must resolve uniquely\.$/,
    /^English and Arabic names resolve to different database villages for canonical pilot village (?:Huwwara|Jamma'in)\.$/,
    /^Multiple (?:Agriculture records|Facilities records) share an import identity; refusing to choose one\.$/,
    /^An (?:Agriculture|Facility) record with this identity has different data\.$/,
    /^Resolved (?:Agriculture|Facility) source ID is missing\.$/,
    /^Usage: npm run import:agriculture-facilities \[-- --apply\|--dry-run\]\. Default is dry-run\.$/,
  ];
  if (safeImportPatterns.some((pattern) => pattern.test(raw))) return raw;
  if (/Foreign key constraint violated/.test(raw)) return "Foreign key constraint violated (details redacted).";
  if (/Unique constraint failed/.test(raw)) return "Unique constraint failed (details redacted).";
  if (/Transaction API error/.test(raw)) return "Prisma transaction error (details redacted).";
  if (/Timed out fetching a new connection from the connection pool/.test(raw)) return "Database connection pool timeout.";
  if (/Can't reach database server/.test(raw)) return "Database connection failed (details redacted).";
  return safePostgresMessage(sqlState, metadataMessages)
    ?? "Error message redacted because it may contain record or connection data.";
}

export function formatImportFailure(error: unknown): ImportFailureDiagnostic {
  const stage = failureStage(error) ?? "validate input";
  const chain = errorChain(error);
  const root = chain[0] ?? error;
  const prismaCode = codeFrom(chain, ["code", "meta"], /^P\d{4}$/);
  const sqlState = codeFrom(chain, ["sqlState", "sqlstate", "code", "meta"], /^[0-9]{2}[0-9A-Z]{3}$/);
  return {
    stage,
    errorType: safeErrorType(root),
    prismaCode,
    sqlState,
    message: safeMessage(root, sqlState, metadataMessagesFrom(chain)),
  };
}
