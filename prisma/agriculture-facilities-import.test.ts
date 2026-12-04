import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  acquireImportAdvisoryLock,
  importDataset,
  parseImportData,
  parseImportMode,
  formatImportFailure,
  type AgricultureCreateData,
  type ExistingAgriculture,
  type ExistingFacility,
  type ExistingSource,
  type FacilityCreateData,
  type ImportReport,
  type ImportSource,
  type ImportTransaction,
  type SourceCreateData,
  type VillageCandidate,
} from "./agriculture-facilities-import";

function sampleData(overrides: Record<string, unknown> = {}): unknown {
  return {
    version: 1,
    sources: [
      {
        title: "Huwwara source",
        publisher: "Publisher",
        source_url: "https://example.test/huwwara.pdf",
        publication_date: null,
        accessed_at: "2026-12-01T00:00:00",
        notes: "Preserve exact source note",
      },
    ],
    agriculture: [
      {
        village_ar: "حوارة",
        village_en: "Huwara",
        activity_name: "Olive cultivation",
        activity_type: "crop",
        description: "Preserve exact description",
        source_url: "https://example.test/huwwara.pdf",
      },
    ],
    facilities: [
      {
        village_ar: "حوارة",
        village_en: "Huwara",
        name: "Public school",
        facility_type: "school",
        description: "Preserve exact facility description",
        source_url: "https://example.test/huwwara.pdf",
      },
    ],
    ...overrides,
  };
}

interface FakeState {
  sources: ExistingSource[];
  agriculture: Array<ExistingAgriculture & { source_id: number }>;
  facilities: Array<ExistingFacility & { source_id: number }>;
  villages: VillageCandidate[];
  writes: number;
  prepared: Array<"dry-run" | "apply">;
  failFacilityCreate: boolean;
  ambiguousSource: boolean;
}

function createFakeState(): FakeState {
  return {
    sources: [],
    agriculture: [],
    facilities: [],
    villages: [
      { id: 51, name_ar: "حوارة", name_en: "Huwwara" },
    ],
    writes: 0,
    prepared: [],
    failFacilityCreate: false,
    ambiguousSource: false,
  };
}

function createFakeTx(state: FakeState): ImportTransaction {
  return {
    async prepare(mode) { state.prepared.push(mode); },
    async findVillages(names, arabicNames) {
      return state.villages.filter((village) =>
        names.includes(village.name_en ?? "") || arabicNames.includes(village.name_ar),
      );
    },
    async findSourcesByUrl(url) {
      const matches = state.sources.filter((source) => source.source_url === url);
      return state.ambiguousSource && matches.length === 1 ? [matches[0], { ...matches[0], id: matches[0].id + 100 }] : matches;
    },
    async createSource(data: SourceCreateData) {
      state.writes += 1;
      const source: ExistingSource = {
        id: state.sources.reduce((max, item) => Math.max(max, item.id), 0) + 1,
        title: data.title,
        publisher: data.publisher ?? null,
        source_url: data.source_url,
        publication_date: data.publication_date ?? null,
        accessed_at: data.accessed_at ?? null,
        notes: data.notes ?? null,
      };
      state.sources.push(source);
      return source;
    },
    async findAgricultureByIdentity(villageId, name) {
      return state.agriculture.filter((row) => row.village_id === villageId && row.activity_name.toLowerCase() === name.toLowerCase());
    },
    async createAgriculture(data: AgricultureCreateData) {
      state.writes += 1;
      const source = state.sources.find((item) => item.id === data.source_id)!;
      state.agriculture.push({
        id: state.agriculture.length + 1,
        ...data,
        description: data.description ?? null,
        source_url: source.source_url,
      });
    },
    async findFacilityByIdentity(villageId, name) {
      return state.facilities.filter((row) => row.village_id === villageId && row.name.toLowerCase() === name.toLowerCase());
    },
    async createFacility(data: FacilityCreateData) {
      if (state.failFacilityCreate) throw new Error("simulated database failure");
      state.writes += 1;
      const source = state.sources.find((item) => item.id === data.source_id)!;
      state.facilities.push({
        id: state.facilities.length + 1,
        ...data,
        description: data.description ?? null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        source_url: source.source_url,
      });
    },
  };
}

function fakeTransactionalClient(state: FakeState) {
  return async (work: (tx: ImportTransaction) => Promise<ImportReport>): Promise<ImportReport> => {
    const snapshot = structuredClone({
      sources: state.sources,
      agriculture: state.agriculture,
      facilities: state.facilities,
      writes: state.writes,
    });
    try {
      return await work(createFakeTx(state));
    } catch (error) {
      state.sources = snapshot.sources;
      state.agriculture = snapshot.agriculture;
      state.facilities = snapshot.facilities;
      state.writes = snapshot.writes;
      throw error;
    }
  };
}

describe("Agriculture and Facilities importer", () => {
  it("executes the advisory lock through executeRaw with integer parameters", async () => {
    const tx = {
      $executeRaw: vi.fn(async (_query: TemplateStringsArray, ..._values: number[]) => 0),
      $queryRaw: vi.fn(),
    };

    await acquireImportAdvisoryLock(tx, 1_874_106_231, 1);

    expect(tx.$executeRaw).toHaveBeenCalledOnce();
    expect(tx.$executeRaw.mock.calls[0][0].join("?")).toBe(
      "SELECT pg_advisory_xact_lock(?::integer, ?::integer)",
    );
    expect(tx.$executeRaw.mock.calls[0].slice(1)).toEqual([1_874_106_231, 1]);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });
  it("validates the supplied file and reports all current records", async () => {
    const raw = JSON.parse(await readFile(path.resolve("prisma/data/agriculture-facilities-final.json"), "utf8")) as unknown;
    const data = parseImportData(raw);
    expect(data.sources).toHaveLength(2);
    expect(data.agriculture).toHaveLength(20);
    expect(data.facilities).toHaveLength(31);
  });

  it("maps village/source metadata to database foreign keys and strips import-only fields", async () => {
    const state = createFakeState();
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "apply");
    expect(report).toMatchObject({ sourcesToCreate: 1, agricultureToCreate: 1, facilitiesToCreate: 1 });
    expect(state.prepared).toEqual(["apply"]);
    expect(state.agriculture[0]).toMatchObject({ village_id: 51, source_id: 1, activity_name: "Olive cultivation", source_url: "https://example.test/huwwara.pdf" });
    expect(state.facilities[0]).toMatchObject({ village_id: 51, source_id: 1, name: "Public school" });
    expect(state.sources[0]).toMatchObject({
      title: "Huwwara source",
      source_url: "https://example.test/huwwara.pdf",
      notes: "Preserve exact source note",
    });
    expect(state.sources[0].accessed_at?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect("village_ar" in state.agriculture[0]).toBe(false);
    expect("village_en" in state.agriculture[0]).toBe(false);
    expect(report).toMatchObject({ conflicts: [], applyBlocked: false, agricultureToCreate: 1, facilitiesToCreate: 1, sourcesToCreate: 1, sourcesReused: 0 });
  });

  it("resolves the Huwara alias to a database row named with canonical Huwwara", async () => {
    const state = createFakeState();
    state.villages = [{ id: 400, name_ar: "حوارة", name_en: "Huwwara" }];
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "dry-run");
    expect(report.agricultureToCreate).toBe(1);
    expect(state.writes).toBe(0);
  });

  it("rejects a missing village and an ambiguous village", async () => {
    const missing = createFakeState();
    missing.villages = [];
    await expect(importDataset(fakeTransactionalClient(missing), sampleData(), "apply")).rejects.toThrow(/Missing database village/);

    const ambiguous = createFakeState();
    ambiguous.villages.push({ id: 52, name_ar: "حوارة", name_en: "Huwara" });
    await expect(importDataset(fakeTransactionalClient(ambiguous), sampleData(), "apply")).rejects.toThrow(/Ambiguous database village/);
    expect(ambiguous.writes).toBe(0);
  });

  it("requires the English alias and Arabic name to identify the same unique village", async () => {
    const matched = createFakeState();
    const report = await importDataset(fakeTransactionalClient(matched), sampleData(), "dry-run");
    expect(report.agricultureToCreate).toBe(1);

    const arabicName = createFakeState().villages[0].name_ar;
    const differentRows = createFakeState();
    differentRows.villages = [
      { id: 51, name_ar: "other Arabic name", name_en: "Huwwara" },
      { id: 52, name_ar: arabicName, name_en: "Different village" },
    ];
    await expect(importDataset(fakeTransactionalClient(differentRows), sampleData(), "dry-run"))
      .rejects.toThrow(/resolve to different database villages/);

    const onlyOneName = createFakeState();
    onlyOneName.villages = [{ id: 51, name_ar: "other Arabic name", name_en: "Huwwara" }];
    await expect(importDataset(fakeTransactionalClient(onlyOneName), sampleData(), "dry-run"))
      .rejects.toThrow(/both names must resolve uniquely/);
  });

  it("detects duplicate input records after alias names resolve to the same village", async () => {
    const state = createFakeState();
    const arabicName = state.villages[0].name_ar;
    const raw = sampleData({
      agriculture: [
        { village_ar: arabicName, village_en: "Huwara", activity_name: "Olive cultivation", activity_type: "crop", description: "Preserve exact description", source_url: "https://example.test/huwwara.pdf" },
        { village_ar: arabicName, village_en: "Huwwara", activity_name: "Olive cultivation", activity_type: "crop", description: "Preserve exact description", source_url: "https://example.test/huwwara.pdf" },
      ],
    });
    const report = await importDataset(fakeTransactionalClient(state), raw, "apply");
    expect(report).toMatchObject({ agricultureToCreate: 1, agricultureSkipped: 0, applyBlocked: true });
    expect(report.conflicts).toHaveLength(1);
    expect(report.conflicts[0]).toMatchObject({ kind: "agriculture", recordIndex: 1, village: "Huwwara" });
    expect(state.writes).toBe(0);
  });

  it("rejects undefined source URLs and ambiguous database source matches", async () => {
    const missing = sampleData({
      agriculture: [{ village_ar: "حوارة", village_en: "Huwara", activity_name: "A", activity_type: "crop", source_url: "https://missing.test/source" }],
    });
    await expect(Promise.resolve().then(() => parseImportData(missing))).rejects.toThrow(/undefined source URL/);

    const ambiguous = createFakeState();
    ambiguous.sources.push({
      id: 1, title: "Huwwara source", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
      publication_date: null, accessed_at: new Date("2026-12-01T00:00:00Z"), notes: "Preserve exact source note",
    });
    ambiguous.ambiguousSource = true;
    await expect(importDataset(fakeTransactionalClient(ambiguous), sampleData(), "apply")).rejects.toThrow(/Multiple database Sources/);
    expect(ambiguous.writes).toBe(0);
  });

  it("skips exact existing records without changing source metadata", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7, title: "Huwwara source", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
      publication_date: null, accessed_at: new Date("2026-12-01T00:00:00Z"), notes: "Preserve exact source note",
    });
    state.agriculture.push({
      id: 1, village_id: 51, activity_name: "Olive cultivation", activity_type: "crop",
      description: "Preserve exact description", source_url: "https://example.test/huwwara.pdf", source_id: 7,
    });
    state.facilities.push({
      id: 1, village_id: 51, name: "Public school", facility_type: "school",
      description: "Preserve exact facility description", latitude: null, longitude: null,
      source_url: "https://example.test/huwwara.pdf", source_id: 7,
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "apply");
    expect(report).toMatchObject({ sourcesReused: 1, agricultureSkipped: 1, facilitiesSkipped: 1 });
    expect(state.writes).toBe(0);
    expect(state.sources[0].title).toBe("Huwwara source");
  });

  it("aborts when the same village/name identity has differing data", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7, title: "Huwwara source", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
      publication_date: null, accessed_at: new Date("2026-12-01T00:00:00Z"), notes: "Preserve exact source note",
    });
    state.agriculture.push({
      id: 1, village_id: 51, activity_name: "Olive cultivation", activity_type: "crop",
      description: "different", source_url: "https://example.test/huwwara.pdf", source_id: 7,
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "apply");
    expect(report).toMatchObject({ agricultureToCreate: 0, agricultureSkipped: 0, applyBlocked: true });
    expect(report.conflicts).toMatchObject([{ kind: "agriculture", recordIndex: 0, identity: "Olive cultivation" }]);
    expect(state.writes).toBe(0);
  });

  it("reports a conflicting Facility and prevents all writes", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7, title: "Huwwara source", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
      publication_date: null, accessed_at: new Date("2026-12-01T00:00:00Z"), notes: "Preserve exact source note",
    });
    state.facilities.push({
      id: 1, village_id: 51, name: "Public school", facility_type: "school",
      description: "different", latitude: null, longitude: null,
      source_url: "https://example.test/huwwara.pdf", source_id: 7,
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "apply");
    expect(report).toMatchObject({ facilitiesToCreate: 0, facilitiesSkipped: 0, applyBlocked: true });
    expect(report.conflicts).toMatchObject([{ kind: "facility", recordIndex: 0, identity: "Public school" }]);
    expect(state.writes).toBe(0);
  });

  it("does not overwrite or silently reuse a Source with conflicting metadata", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7, title: "Different title", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
      publication_date: null, accessed_at: new Date("2026-12-01T00:00:00Z"), notes: "Preserve exact source note",
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "apply");
    expect(report).toMatchObject({ sourcesToCreate: 0, sourcesReused: 0, applyBlocked: true });
    expect(report.conflicts[0]).toMatchObject({ kind: "source", identity: "https://example.test/huwwara.pdf" });
    expect(state.writes).toBe(0);
    expect(state.sources[0].title).toBe("Different title");
  });

  it("reports source metadata differences by field and preserves null/date distinctions", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7,
      title: "Database title",
      publisher: null,
      source_url: "https://example.test/huwwara.pdf",
      publication_date: new Date("2020-05-06T00:00:00.000Z"),
      accessed_at: new Date("2026-12-02T00:00:00.000Z"),
      notes: "Database note",
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "dry-run");
    expect(report.conflicts[0].fieldDifferences).toEqual([
      { field: "title", importedValue: "Huwwara source", databaseValue: "Database title" },
      { field: "publisher", importedValue: "Publisher", databaseValue: null },
      { field: "publication_date", importedValue: null, databaseValue: "2020-05-06" },
      { field: "accessed_at", importedValue: "2026-12-01T00:00:00", databaseValue: "2026-12-02T00:00:00.000Z" },
      { field: "notes", importedValue: "Preserve exact source note", databaseValue: "Database note" },
    ]);
    expect(state.writes).toBe(0);
  });

  it("treats equivalent date representations as equal without weakening source conflict policy", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7,
      title: "Huwwara source",
      publisher: "Publisher",
      source_url: "https://example.test/huwwara.pdf",
      publication_date: new Date("2026-12-01T00:00:00.000Z"),
      accessed_at: new Date("2026-12-01T00:00:00.000Z"),
      notes: "Preserve exact source note",
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData({
      sources: [{
        title: "Huwwara source", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
        publication_date: "2026-12-01", accessed_at: "2026-12-01T00:00:00", notes: "Preserve exact source note",
      }],
    }), "dry-run");
    expect(report.conflicts).toEqual([]);
    expect(report.sourcesReused).toBe(1);
    expect(report.writesWillOccur).toBe(false);
    expect(state.writes).toBe(0);
  });

  it("is repeatable: the second apply skips everything written by the first", async () => {
    const state = createFakeState();
    const transaction = fakeTransactionalClient(state);
    const first = await importDataset(transaction, sampleData(), "apply");
    const second = await importDataset(transaction, sampleData(), "apply");
    expect(first).toMatchObject({ sourcesToCreate: 1, agricultureToCreate: 1, facilitiesToCreate: 1 });
    expect(second).toMatchObject({ sourcesReused: 1, agricultureSkipped: 1, facilitiesSkipped: 1 });
    expect(state.sources).toHaveLength(1);
    expect(state.agriculture).toHaveLength(1);
    expect(state.facilities).toHaveLength(1);
  });

  it("rolls back all writes when a later insert fails", async () => {
    const state = createFakeState();
    state.failFacilityCreate = true;
    await expect(importDataset(fakeTransactionalClient(state), sampleData(), "apply")).rejects.toThrow(/simulated database failure/);
    expect(state.sources).toHaveLength(0);
    expect(state.agriculture).toHaveLength(0);
    expect(state.facilities).toHaveLength(0);
    expect(state.writes).toBe(0);
  });

  it("reports the exact stage for failures in prepare, resolution, and create phases", async () => {
    const cases = [
      { stage: "prepare / advisory lock", method: "prepare" },
      { stage: "resolve villages", method: "findVillages" },
      { stage: "resolve sources", method: "findSourcesByUrl" },
      { stage: "resolve records", method: "findAgricultureByIdentity" },
      { stage: "create sources", method: "createSource" },
      { stage: "create agriculture", method: "createAgriculture" },
      { stage: "create facilities", method: "createFacility" },
    ] as const;
    for (const testCase of cases) {
      const state = createFakeState();
      const tx = createFakeTx(state);
      const failure = Object.assign(new Error("synthetic safe test failure"), { code: "P2002" });
      Object.assign(tx, { [testCase.method]: async () => { throw failure; } });
      const result = await importDataset(async (work) => work(tx), sampleData(), "apply")
        .catch((error: unknown) => error);
      expect(result).toBe(failure);
      expect(formatImportFailure(result).stage).toBe(testCase.stage);
    }
  });

  it("reports transaction failures, preserves Prisma and SQLSTATE codes, and redacts sensitive message content", async () => {
    const original = Object.assign(
      new Error("password=hunter2 DATABASE_URL=postgresql://alice:hunter2@127.0.0.1:5433/qaryati_db email=person@example.test"),
      { name: "PrismaClientKnownRequestError", code: "P2002", cause: Object.assign(new Error("duplicate key"), { code: "23505" }) },
    );
    const failure = await importDataset(async () => { throw original; }, sampleData(), "apply")
      .catch((error: unknown) => error);
    const diagnostic = formatImportFailure(failure);
    expect(diagnostic).toEqual({
      stage: "transaction",
      errorType: "PrismaClientKnownRequestError",
      prismaCode: "P2002",
      sqlState: "23505",
      message: "PostgreSQL unique constraint violation. (SQLSTATE 23505).",
    });
    const output = JSON.stringify(diagnostic);
    expect(output).not.toContain("hunter2");
    expect(output).not.toContain("postgresql://");
    expect(output).not.toContain("person@example.test");
  });

  it("extracts P2010 metadata without changing the original error or its prepare stage", async () => {
    const original = Object.assign(new Error("Raw query failed"), {
      name: "PrismaClientKnownRequestError",
      code: "P2010",
      meta: {
        code: "42501",
        message: "permission denied for function pg_advisory_xact_lock password=hunter2",
      },
    });
    const tx = createFakeTx(createFakeState());
    Object.assign(tx, { prepare: async () => { throw original; } });

    const failure = await importDataset(async (work) => work(tx), sampleData(), "apply")
      .catch((error: unknown) => error);

    expect(failure).toBe(original);
    expect(formatImportFailure(failure)).toEqual({
      stage: "prepare / advisory lock",
      errorType: "PrismaClientKnownRequestError",
      prismaCode: "P2010",
      sqlState: "42501",
      message: "PostgreSQL permission denied. (SQLSTATE 42501).",
    });
    expect(JSON.stringify(formatImportFailure(failure))).not.toContain("hunter2");
  });

  it("reads SQLSTATE and safely classifies metadata from a nested cause", () => {
    const error = Object.assign(new Error("Raw query failed"), {
      code: "P2010",
      cause: Object.assign(new Error("Adapter error"), {
        meta: {
          code: "42883",
          message: "function pg_advisory_xact_lock does not exist; DATABASE_URL=postgresql://user:secret@host/db",
        },
      }),
    });

    const diagnostic = formatImportFailure(error);

    expect(diagnostic).toMatchObject({
      prismaCode: "P2010",
      sqlState: "42883",
      message: "PostgreSQL function or operator not found. (SQLSTATE 42883).",
    });
    expect(JSON.stringify(diagnostic)).not.toContain("postgresql://");
    expect(JSON.stringify(diagnostic)).not.toContain("secret");
  });

  it("does not report a Prisma error code as a PostgreSQL SQLSTATE", () => {
    const error = Object.assign(new Error("Unique constraint failed on the fields: (id)"), { code: "P2002" });
    expect(formatImportFailure(error)).toMatchObject({ prismaCode: "P2002", sqlState: null });
  });

  it("keeps the transaction stage attached when an outer database transaction fails", async () => {
    const failure = new Error("synthetic commit failure");
    const result = await importDataset(async () => { throw failure; }, sampleData(), "apply")
      .catch((error: unknown) => error);
    expect(result).toBe(failure);
    expect(formatImportFailure(result).stage).toBe("transaction");
  });

  it("dry-run performs no create operations", async () => {
    const state = createFakeState();
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "dry-run");
    expect(report.mode).toBe("dry-run");
    expect(report.agricultureToCreate).toBe(1);
    expect(state.writes).toBe(0);
    expect(state.prepared).toEqual(["dry-run"]);
  });

  it("defaults to dry-run and allows writes only with explicit --apply", () => {
    expect(parseImportMode([])).toBe("dry-run");
    expect(parseImportMode(["--dry-run"])).toBe("dry-run");
    expect(parseImportMode(["--apply"])).toBe("apply");
    expect(() => parseImportMode(["--apply", "--dry-run"])).toThrow(/Usage:/);
    expect(() => parseImportMode(["--force"])).toThrow(/Usage:/);
  });

  it("does not manufacture audit records without an actor", async () => {
    const state = createFakeState();
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "apply");
    expect(report.auditLogsWritten).toBe(0);
    expect(report.auditLogging).toBe("not written: no actor supplied");
  });

  it("reports exact planned counts and the API write coordination requirement", async () => {
    const state = createFakeState();
    state.sources.push({
      id: 7, title: "Huwwara source", publisher: "Publisher", source_url: "https://example.test/huwwara.pdf",
      publication_date: null, accessed_at: new Date("2026-12-01T00:00:00Z"), notes: "Preserve exact source note",
    });
    state.agriculture.push({
      id: 3, village_id: 51, activity_name: "Olive cultivation", activity_type: "crop",
      description: "Preserve exact description", source_url: "https://example.test/huwwara.pdf", source_id: 7,
    });
    const report = await importDataset(fakeTransactionalClient(state), sampleData(), "dry-run");
    expect(report).toMatchObject({
      sourcesToCreate: 0, sourcesReused: 1,
      agricultureToCreate: 0, agricultureSkipped: 1,
      facilitiesToCreate: 1, facilitiesSkipped: 0,
      conflicts: [], applyBlocked: false, auditLogsWritten: 0,
    });
    expect(report.writeCoordination).toMatch(/Pause API writes during apply/);
    expect(state.writes).toBe(0);
  });
});
