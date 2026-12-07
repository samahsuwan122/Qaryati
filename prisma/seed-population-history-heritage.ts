import "dotenv/config";
import { Pool, PoolClient } from "pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type SourceData = {
  title: string;
  publisher: string | null;
  source_url: string;
  publication_date: string | null;
  accessed_at: string | null;
  notes: string | null;
};

type RecordData = {
  village_ar: string;
  village_en: string | null;
  source_url: string;
};

type PopulationData = RecordData & {
  population_count: number;
  reference_date: number;
  notes: string | null;
};

type EventData = RecordData & {
  title: string;
  description: string;
  event_date: string | null;
};

type HeritageData = RecordData & {
  name: string;
  description: string;
  category: string;
};

type Dataset = {
  version: number;
  sources: SourceData[];
  populationRecords: PopulationData[];
  historicalEvents: EventData[];
  heritageItems: HeritageData[];
};

type Locality = {
  pcbsCode: string;
  name_ar: string;
  name_en: string;
  englishAliases?: string[];
};

type DbRow = Record<string, unknown> & {
  id: number;
};

type Counts = {
  inserted: number;
  existing: number;
};

const fail = (message: string): never => {
  throw new Error(message);
};

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(path), "utf8")) as T;
}

function normalizeDate(value: unknown): string | null {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return String(value).slice(0, 10);
}

function normalizeTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();

  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString();
}

function sameTimestamp(a: unknown, b: unknown): boolean {
  return normalizeTimestamp(a) === normalizeTimestamp(b);
}

function validateTarget(connectionString: string): void {
  const url = new URL(connectionString);

  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "5433" ||
    url.pathname !== "/qaryati_db"
  ) {
    fail(
      "Database target rejected. Only the local Qaryati database is allowed.",
    );
  }

  for (const [name, value] of url.searchParams.entries()) {
    if (name !== "schema" || value !== "public") {
      fail("Unsupported database connection options.");
    }
  }
}

function validateDataset(data: Dataset, localities: Locality[]): void {
  if (
    data.version !== 1 ||
    data.sources.length !== 47 ||
    data.populationRecords.length !== 66 ||
    data.historicalEvents.length !== 3 ||
    data.heritageItems.length !== 36 ||
    localities.length !== 33
  ) {
    fail("Dataset counts do not match the verified export.");
  }

  const codes = localities.map((item) => item.pcbsCode);
  const names = localities.map((item) => item.name_ar);
  const urls = data.sources.map((item) => item.source_url);

  if (
    new Set(codes).size !== 33 ||
    new Set(names).size !== 33 ||
    new Set(urls).size !== 47 ||
    urls.some((url) => !url)
  ) {
    fail("Duplicate or missing locality codes, names, or source URLs.");
  }

  const localityNames = new Set(names);
  const sourceUrls = new Set(urls);

  const allRecords = [
    ...data.populationRecords,
    ...data.historicalEvents,
    ...data.heritageItems,
  ];

  for (const record of allRecords) {
    if (!localityNames.has(record.village_ar)) {
      fail(`Unknown village in dataset: ${record.village_ar}`);
    }

    if (!record.source_url || !sourceUrls.has(record.source_url)) {
      fail(`Unknown source URL for village: ${record.village_ar}`);
    }
  }
}

async function findVillage(
  client: PoolClient,
  locality: Locality,
): Promise<number> {
  const result = await client.query<DbRow>(
    `SELECT id, name_ar, name_en
     FROM "Villages"
     WHERE name_ar = $1`,
    [locality.name_ar],
  );

  if (result.rows.length !== 1) {
    fail(
      `Village matching failed for ${locality.name_ar}. Matches: ${result.rows.length}`,
    );
  }

  const village = result.rows[0];

  const acceptedEnglishNames = [
    locality.name_en,
    ...(locality.englishAliases ?? []),
  ];

  if (
    typeof village.name_en !== "string" ||
    !acceptedEnglishNames.includes(village.name_en)
  ) {
    fail(
      `English village name mismatch: ${locality.name_ar}. Database: ${village.name_en}. Accepted: ${acceptedEnglishNames.join(", ")}`,
    );
  }

  return Number(village.id);
}
async function seedSources(
  client: PoolClient,
  sources: SourceData[],
  apply: boolean,
): Promise<Map<string, number>> {
  const sourceIds = new Map<string, number>();
  const counts: Counts = { inserted: 0, existing: 0 };

  for (const source of sources) {
    const result = await client.query<DbRow>(
      `SELECT id, title, publisher, source_url,
              publication_date, accessed_at, notes
       FROM "Sources"
       WHERE source_url = $1`,
      [source.source_url],
    );

    if (result.rows.length > 1) {
      fail(`Duplicate source URL in database: ${source.source_url}`);
    }

    if (result.rows.length === 1) {
      const row = result.rows[0];

      const identical =
        row.title === source.title &&
        row.publisher === source.publisher &&
        row.source_url === source.source_url &&
        normalizeDate(row.publication_date) ===
          normalizeDate(source.publication_date) &&
        sameTimestamp(row.accessed_at, source.accessed_at) &&
        row.notes === source.notes;

      if (!identical) {
        console.error("Source comparison details:", {
          sourceUrl: source.source_url,
          titleMatches: row.title === source.title,
          publisherMatches: row.publisher === source.publisher,
          urlMatches: row.source_url === source.source_url,
          publicationDate: {
            database: normalizeDate(row.publication_date),
            json: normalizeDate(source.publication_date),
          },
          accessedAt: {
            databaseRaw: row.accessed_at,
            databaseType: typeof row.accessed_at,
            databaseNormalized: normalizeTimestamp(row.accessed_at),
            jsonRaw: source.accessed_at,
            jsonNormalized: normalizeTimestamp(source.accessed_at),
            matches: sameTimestamp(row.accessed_at, source.accessed_at),
          },
          notesMatch: row.notes === source.notes,
        });
        fail(`Source conflict detected: ${source.source_url}`);
      }

      sourceIds.set(source.source_url, Number(row.id));
      counts.existing++;
      continue;
    }

    counts.inserted++;

    if (apply) {
      const inserted = await client.query<DbRow>(
        `INSERT INTO "Sources"
          (title, publisher, source_url, publication_date, accessed_at, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          source.title,
          source.publisher,
          source.source_url,
          source.publication_date,
          source.accessed_at,
          source.notes,
        ],
      );

      sourceIds.set(source.source_url, Number(inserted.rows[0].id));
    }
  }

  console.log("Sources:", counts);
  return sourceIds;
}

async function seedPopulation(
  client: PoolClient,
  records: PopulationData[],
  villages: Map<string, number>,
  sources: Map<string, number>,
  apply: boolean,
): Promise<Counts> {
  const counts: Counts = { inserted: 0, existing: 0 };

  for (const record of records) {
    const villageId = villages.get(record.village_ar);
    if (!villageId) fail(`Village ID not found: ${record.village_ar}`);

    const result = await client.query<DbRow>(
      `SELECT p.id, p.population_count, p.reference_date,
              p.notes, s.source_url
       FROM "Population_Records" p
       LEFT JOIN "Sources" s ON s.id = p.source_id
       WHERE p.village_id = $1 AND p.reference_date = $2`,
      [villageId, record.reference_date],
    );

    if (result.rows.length > 1) {
      fail(
        `Duplicate population records: ${record.village_ar}, ${record.reference_date}`,
      );
    }

    if (result.rows.length === 1) {
      const row = result.rows[0];

      const identical =
        Number(row.population_count) === record.population_count &&
        row.notes === record.notes &&
        row.source_url === record.source_url;

      if (!identical) {
        fail(
          `Population conflict: ${record.village_ar}, ${record.reference_date}`,
        );
      }

      counts.existing++;
      continue;
    }

    counts.inserted++;

    if (apply) {
      const sourceId = sources.get(record.source_url);
      if (!sourceId) fail(`Source ID not found: ${record.source_url}`);

      await client.query(
        `INSERT INTO "Population_Records"
          (village_id, population_count, reference_date, source_id, notes)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          villageId,
          record.population_count,
          record.reference_date,
          sourceId,
          record.notes,
        ],
      );
    }
  }

  return counts;
}

async function seedEvents(
  client: PoolClient,
  records: EventData[],
  villages: Map<string, number>,
  sources: Map<string, number>,
  apply: boolean,
): Promise<Counts> {
  const counts: Counts = { inserted: 0, existing: 0 };

  for (const record of records) {
    const villageId = villages.get(record.village_ar);
    if (!villageId) fail(`Village ID not found: ${record.village_ar}`);

    const result = await client.query<DbRow>(
      `SELECT h.id, h.title, h.description, h.event_date,
              s.source_url
       FROM "Historical_Events" h
       LEFT JOIN "Sources" s ON s.id = h.source_id
       WHERE h.village_id = $1 AND h.title = $2`,
      [villageId, record.title],
    );

    if (result.rows.length > 1) {
      fail(
        `Duplicate historical events: ${record.village_ar}, ${record.title}`,
      );
    }

    if (result.rows.length === 1) {
      const row = result.rows[0];

      const identical =
        row.description === record.description &&
        normalizeDate(row.event_date) === normalizeDate(record.event_date) &&
        row.source_url === record.source_url;

      if (!identical) {
        fail(
          `Historical event conflict: ${record.village_ar}, ${record.title}`,
        );
      }

      counts.existing++;
      continue;
    }

    counts.inserted++;

    if (apply) {
      const sourceId = sources.get(record.source_url);
      if (!sourceId) fail(`Source ID not found: ${record.source_url}`);

      await client.query(
        `INSERT INTO "Historical_Events"
          (village_id, title, description, event_date, source_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          villageId,
          record.title,
          record.description,
          record.event_date,
          sourceId,
        ],
      );
    }
  }

  return counts;
}

async function seedHeritage(
  client: PoolClient,
  records: HeritageData[],
  villages: Map<string, number>,
  sources: Map<string, number>,
  apply: boolean,
): Promise<Counts> {
  const counts: Counts = { inserted: 0, existing: 0 };

  for (const record of records) {
    const villageId = villages.get(record.village_ar);
    if (!villageId) fail(`Village ID not found: ${record.village_ar}`);

    const result = await client.query<DbRow>(
      `SELECT h.id, h.name, h.description, h.category,
              s.source_url
       FROM "Heritage_Items" h
       LEFT JOIN "Sources" s ON s.id = h.source_id
       WHERE h.village_id = $1 AND h.name = $2`,
      [villageId, record.name],
    );

    if (result.rows.length > 1) {
      fail(`Duplicate heritage items: ${record.village_ar}, ${record.name}`);
    }

    if (result.rows.length === 1) {
      const row = result.rows[0];

      const identical =
        row.description === record.description &&
        row.category === record.category &&
        row.source_url === record.source_url;

      if (!identical) {
        fail(`Heritage conflict: ${record.village_ar}, ${record.name}`);
      }

      counts.existing++;
      continue;
    }

    counts.inserted++;

    if (apply) {
      const sourceId = sources.get(record.source_url);
      if (!sourceId) fail(`Source ID not found: ${record.source_url}`);

      await client.query(
        `INSERT INTO "Heritage_Items"
          (village_id, name, description, category, source_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [villageId, record.name, record.description, record.category, sourceId],
      );
    }
  }

  return counts;
}

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const dryRun = process.argv.includes("--dry-run");

  if (apply && dryRun) {
    fail("Choose either --apply or --dry-run, not both.");
  }

  const connectionString =
    process.env.PILOT_DATABASE_URL ?? process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("PILOT_DATABASE_URL is required.");
  }

  validateTarget(connectionString);

  const data = readJson<Dataset>(
    "prisma/data/population-history-heritage.json",
  );

  const pilot = readJson<{ localities: Locality[] }>(
    "prisma/data/west-bank-pilot.json",
  );

  validateDataset(data, pilot.localities);

  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 10000,
    max: 1,
  });

  let client: PoolClient | undefined;

  try {
    client = await pool.connect();

    if (apply) {
      await client.query("BEGIN");
      await client.query("SET LOCAL lock_timeout = '10s'");
      await client.query("SET LOCAL statement_timeout = '60s'");
      await client.query(
        `LOCK TABLE
          "Villages",
          "Sources",
          "Population_Records",
          "Historical_Events",
          "Heritage_Items"
         IN SHARE ROW EXCLUSIVE MODE`,
      );
    } else {
      await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    }

    const identity = await client.query<{ database_name: string }>(
      `SELECT current_database() AS database_name`,
    );

    if (identity.rows[0]?.database_name !== "qaryati_db") {
      fail("Database identity verification failed.");
    }

    const villages = new Map<string, number>();

    for (const locality of pilot.localities) {
      const id = await findVillage(client, locality);
      villages.set(locality.name_ar, id);
    }

    console.log("Village mapping verified:", villages.size);

    const sourceIds = await seedSources(client, data.sources, apply);

    const population = await seedPopulation(
      client,
      data.populationRecords,
      villages,
      sourceIds,
      apply,
    );

    const events = await seedEvents(
      client,
      data.historicalEvents,
      villages,
      sourceIds,
      apply,
    );

    const heritage = await seedHeritage(
      client,
      data.heritageItems,
      villages,
      sourceIds,
      apply,
    );

    console.log("\nPopulation:", population);
    console.log("Historical events:", events);
    console.log("Heritage:", heritage);

    if (apply) {
      await client.query("COMMIT");
      console.log("\nSeed completed successfully.");
    } else {
      await client.query("ROLLBACK");
      console.log("\nDry run completed. No database changes were made.");
    }
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => undefined);
    }
    throw error;
  } finally {
    client?.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error("Seed failed:", message);
  process.exitCode = 1;
});
