import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";

const DATABASE_TEST_FLAG = "RUN_POPULATION_AUDIT_DB_TESTS";

function isDedicatedTestDatabase(databaseUrl: string | undefined): boolean {
  if (!databaseUrl) return false;

  try {
    const url = new URL(databaseUrl);
    return (
      (url.protocol === "postgresql:" || url.protocol === "postgres:") &&
      url.hostname === "127.0.0.1" &&
      url.port === "55437" &&
      /^\/qaryati_test_[a-f0-9]{16}$/.test(url.pathname)
    );
  } catch {
    return false;
  }
}

test(
  "Population CREATE and UPDATE audit writes are atomic",
  { skip: process.env[DATABASE_TEST_FLAG] !== "1" },
  async (t) => {
    const testDatabaseUrl = process.env.TEST_DATABASE_URL;
    assert.ok(
      process.env.DATABASE_URL === testDatabaseUrl &&
        isDedicatedTestDatabase(testDatabaseUrl),
      "Requires a fresh, dedicated loopback PostgreSQL test database.",
    );

    const [{ prisma }, { PrismaPopulationRepository }] = await Promise.all([
      import("../../src/shared/prisma.js"),
      import("../../src/modules/population/repositories/population.repository.js"),
    ]);

    let roleId: number | undefined;
    let actorId: number | undefined;
    let areaId: number | undefined;
    let villageId: number | undefined;
    let sourceId: number | undefined;

    t.after(async () => {
      try {
        if (villageId !== undefined) {
          const records = await prisma.populationRecord.findMany({
            where: { village_id: villageId },
            select: { id: true },
          });
          const recordIds = records.map((record) => record.id);

          if (recordIds.length > 0) {
            await prisma.auditLog.deleteMany({
              where: {
                entity_type: "PopulationRecord",
                entity_id: { in: recordIds },
              },
            });
          }
          await prisma.populationRecord.deleteMany({ where: { village_id: villageId } });
          await prisma.village.delete({ where: { id: villageId } });
        }
        if (sourceId !== undefined) {
          await prisma.source.delete({ where: { id: sourceId } });
        }
        if (areaId !== undefined) {
          await prisma.administrativeArea.delete({ where: { id: areaId } });
        }
        if (actorId !== undefined) {
          await prisma.user.delete({ where: { id: actorId } });
        }
        if (roleId !== undefined) {
          await prisma.role.delete({ where: { id: roleId } });
        }
      } finally {
        await prisma.$disconnect();
      }
    });

    const suffix = randomUUID();
    const role = await prisma.role.create({
      data: { name: `population-audit-${suffix}` },
    });
    roleId = role.id;
    const actor = await prisma.user.create({
      data: {
        name: "Population Audit Actor",
        email: `population-audit-${suffix}@example.test`,
        password_hash: "unused",
        role_id: role.id,
      },
    });
    actorId = actor.id;
    const area = await prisma.administrativeArea.create({
      data: {
        name_ar: `Population Audit Area ${suffix}`,
        area_type: "governorate",
      },
    });
    areaId = area.id;
    const village = await prisma.village.create({
      data: {
        name_ar: `Population Audit Village ${suffix}`,
        administrative_area_id: area.id,
      },
    });
    villageId = village.id;
    const source = await prisma.source.create({
      data: { title: `Population Audit Source ${suffix}` },
    });
    sourceId = source.id;

    const repository = new PrismaPopulationRepository();
    const created = await repository.create(
      {
        village_id: village.id,
        population_count: 1200,
        reference_date: 2024,
        source_id: source.id,
        notes: "Initial population record",
      },
      actor.id,
    );
    const createLog = await prisma.auditLog.findFirstOrThrow({
      where: {
        entity_type: "PopulationRecord",
        entity_id: created.id,
        action: "CREATE",
      },
    });
    assert.equal(createLog.user_id, actor.id);
    assert.equal(
      (createLog.new_values as Record<string, unknown>).population_count,
      1200,
    );

    const updated = await repository.update(
      created.id,
      { population_count: 1500, notes: "Updated population record" },
      actor.id,
    );
    assert.equal(updated?.population_count, 1500);
    const updateLog = await prisma.auditLog.findFirstOrThrow({
      where: {
        entity_type: "PopulationRecord",
        entity_id: created.id,
        action: "UPDATE",
      },
    });
    assert.equal(updateLog.user_id, actor.id);
    assert.equal(
      (updateLog.old_values as Record<string, unknown>).population_count,
      1200,
    );
    assert.equal(
      (updateLog.new_values as Record<string, unknown>).population_count,
      1500,
    );

    const invalidActorId = 2_147_483_647;
    assert.equal(await prisma.user.count({ where: { id: invalidActorId } }), 0);
    const recordCount = await prisma.populationRecord.count({
      where: { village_id: village.id },
    });
    await assert.rejects(
      repository.create(
        {
          village_id: village.id,
          population_count: 2000,
          reference_date: 2023,
          source_id: source.id,
        },
        invalidActorId,
      ),
    );
    assert.equal(
      await prisma.populationRecord.count({ where: { village_id: village.id } }),
      recordCount,
    );

    await assert.rejects(
      repository.update(created.id, { population_count: 1800 }, invalidActorId),
    );
    assert.equal(
      (await prisma.populationRecord.findUniqueOrThrow({ where: { id: created.id } }))
        .population_count,
      1500,
    );
    assert.equal(
      await prisma.auditLog.count({
        where: {
          entity_type: "PopulationRecord",
          entity_id: created.id,
          action: "UPDATE",
        },
      }),
      1,
    );
  },
);
