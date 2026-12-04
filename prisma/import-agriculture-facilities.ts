import "dotenv/config";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "../src/generated/prisma/client";
import type { Prisma as PrismaTypes } from "../src/generated/prisma/client";
import { prisma } from "../src/shared/database/prisma";
import {
  acquireImportAdvisoryLock,
  importDataset,
  parseImportMode,
  type AgricultureCreateData,
  type ExistingAgriculture,
  type ExistingFacility,
  type ExistingSource,
  type FacilityCreateData,
  type ImportReport,
  formatImportFailure,
  type ImportTransaction,
  type SourceCreateData,
  type VillageCandidate,
} from "./agriculture-facilities-import";

const INPUT_PATH = path.resolve("prisma/data/agriculture-facilities-final.json");
const IMPORT_LOCK_CLASS = 1_874_106_231;
const IMPORT_LOCK_OBJECT = 1;

function makeImportTransaction(tx: PrismaTypes.TransactionClient): ImportTransaction {
  return {
    async prepare(mode) {
      if (mode === "dry-run") {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      } else {
        await acquireImportAdvisoryLock(tx, IMPORT_LOCK_CLASS, IMPORT_LOCK_OBJECT);
      }
    },

    findVillages(englishNames, arabicNames): Promise<VillageCandidate[]> {
      return tx.village.findMany({
        where: {
          OR: [
            { name_en: { in: englishNames } },
            { name_ar: { in: arabicNames } },
          ],
        },
        select: { id: true, name_ar: true, name_en: true },
      });
    },

    findSourcesByUrl(sourceUrl): Promise<ExistingSource[]> {
      return tx.source.findMany({
        where: { source_url: sourceUrl },
        select: {
          id: true,
          title: true,
          publisher: true,
          source_url: true,
          publication_date: true,
          accessed_at: true,
          notes: true,
        },
      });
    },

    createSource(data: SourceCreateData): Promise<ExistingSource> {
      return tx.source.create({ data });
    },

    async findAgricultureByIdentity(villageId, activityName): Promise<ExistingAgriculture[]> {
      const rows = await tx.agriculture.findMany({
        where: { village_id: villageId, activity_name: { equals: activityName, mode: "insensitive" } },
        select: {
          id: true,
          village_id: true,
          activity_name: true,
          activity_type: true,
          description: true,
          source: { select: { source_url: true } },
        },
      });
      return rows.map((row) => ({ ...row, source_url: row.source?.source_url ?? null }));
    },

    createAgriculture(data: AgricultureCreateData): Promise<unknown> {
      return tx.agriculture.create({ data });
    },

    async findFacilityByIdentity(villageId, name): Promise<ExistingFacility[]> {
      const rows = await tx.facility.findMany({
        where: { village_id: villageId, name: { equals: name, mode: "insensitive" } },
        select: {
          id: true,
          village_id: true,
          name: true,
          facility_type: true,
          description: true,
          latitude: true,
          longitude: true,
          source: { select: { source_url: true } },
        },
      });
      return rows.map((row) => ({
        id: row.id,
        village_id: row.village_id,
        name: row.name,
        facility_type: row.facility_type,
        description: row.description,
        latitude: row.latitude === null ? null : Number(row.latitude),
        longitude: row.longitude === null ? null : Number(row.longitude),
        source_url: row.source?.source_url ?? null,
      }));
    },

    createFacility(data: FacilityCreateData): Promise<unknown> {
      return tx.facility.create({ data });
    },
  };
}

async function readInput(): Promise<unknown> {
  let contents: string;
  try {
    contents = await readFile(INPUT_PATH, "utf8");
  } catch {
    throw new Error("Import file is missing or unreadable.");
  }
  try {
    return JSON.parse(contents) as unknown;
  } catch {
    throw new Error("Import file is not valid JSON.");
  }
}

async function main(): Promise<void> {
  const mode = parseImportMode(process.argv.slice(2));
  const input = await readInput();
  const report: ImportReport = await importDataset(
    (work) => prisma.$transaction(
      (tx) => work(makeImportTransaction(tx)),
      {
        timeout: 60_000,
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    ),
    input,
    mode,
  );
  console.log(JSON.stringify(report, null, 2));
  if (mode === "dry-run") console.log("Dry-run used a read-only transaction; no records were written.");
  if (report.applyBlocked) {
    console.error("Conflicts were found. No import records were written.");
    process.exitCode = 1;
  }
  console.log(report.writeCoordination);
  console.log("Audit logs were not written because this import has no authenticated actor.");
}

main()
  .catch((error: unknown) => {
    console.error(JSON.stringify(formatImportFailure(error)));
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch {
      console.error("Prisma client disconnect failed; no database details were printed.");
    }
  });
