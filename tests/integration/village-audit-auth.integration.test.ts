import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import { prisma } from "../../src/shared/database/prisma";
import { PrismaVillageRepository } from "../../src/modules/villages/repositories/village.repository";
import { GeographyRepository } from "../../src/modules/villages/repositories/geography.repository";
import { GeographyService } from "../../src/modules/villages/services/geography.service";
import { GeographyError } from "../../src/modules/villages/validators/geography.validator";

test("Village and geography writes share transactions with their audit logs", async (t) => {
  t.after(async () => prisma.$disconnect());
  const role = await prisma.role.create({ data: { name: `audit-admin-${randomUUID()}` } });
  const actor = await prisma.user.create({
    data: { name: "Audit Actor", email: `actor-${randomUUID()}@example.test`, password_hash: "unused", role_id: role.id },
  });
  const area = await prisma.administrativeArea.create({ data: { name_ar: "محافظة اختبار", area_type: "governorate" } });
  const villages = new PrismaVillageRepository(prisma);
  const geographyRepository = new GeographyRepository(prisma);
  const geography = new GeographyService(geographyRepository);

  const input = { name_ar: "قرية التدقيق", name_en: "Audit Village", governorate_id: area.id, land_area: 12.34 };
  const village = await villages.create(input, actor.id);
  const createLog = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "Village", entity_id: village.id, action: "CREATE" } });
  assert.equal(createLog.user_id, actor.id);
  assert.equal((createLog.new_values as Record<string, unknown>).land_area, "12.34");
  assert.equal((createLog.new_values as Record<string, unknown>).description, null);

  await t.test("update snapshots and rollback on audit failure", async () => {
    const updated = await villages.update(village.id, { name_ar: "اسم محدّث" }, actor.id);
    assert.equal(updated?.name_ar, "اسم محدّث");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "Village", entity_id: village.id, action: "UPDATE" } });
    assert.equal((log.old_values as Record<string, unknown>).name_ar, input.name_ar);
    assert.equal((log.new_values as Record<string, unknown>).name_ar, "اسم محدّث");

    await assert.rejects(villages.update(village.id, { name_ar: "must rollback" }, 2_147_483_647));
    assert.equal((await prisma.village.findUniqueOrThrow({ where: { id: village.id } })).name_ar, "اسم محدّث");
  });

  await t.test("missing villages produce no audit and audit failure rolls back create", async () => {
    const before = await prisma.auditLog.count({ where: { entity_type: "Village" } });
    assert.equal(await villages.update(2_147_483_647, { name_ar: "absent" }, actor.id), null);
    assert.equal(await villages.deleteById(2_147_483_647, actor.id), "not_found");
    assert.equal(await prisma.auditLog.count({ where: { entity_type: "Village" } }), before);

    const count = await prisma.village.count();
    await assert.rejects(villages.create({ ...input, name_ar: "rollback" }, 2_147_483_647));
    assert.equal(await prisma.village.count(), count);
  });

  await t.test("delete dependency and audit failure do not record successful deletion", async () => {
    const protectedVillage = await villages.create({ ...input, name_ar: "has child" }, actor.id);
    await prisma.villageName.create({ data: { village_id: protectedVillage.id, name: "child", language: "en", name_type: "alternative" } });
    assert.equal(await villages.deleteById(protectedVillage.id, actor.id), "has_dependencies");
    assert.equal(await prisma.auditLog.count({ where: { entity_type: "Village", entity_id: protectedVillage.id, action: "DELETE" } }), 0);

    const deletable = await villages.create({ ...input, name_ar: "delete rollback" }, actor.id);
    await assert.rejects(villages.deleteById(deletable.id, 2_147_483_647));
    assert.ok(await prisma.village.findUnique({ where: { id: deletable.id } }));
    assert.equal(await prisma.auditLog.count({ where: { entity_type: "Village", entity_id: deletable.id, action: "DELETE" } }), 0);

    assert.equal(await villages.deleteById(village.id, actor.id), "deleted");
    const deletedLog = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "Village", entity_id: village.id, action: "DELETE" } });
    assert.equal(deletedLog.user_id, actor.id);
    assert.equal((deletedLog.old_values as Record<string, unknown>).name_ar, "اسم محدّث");
  });

  await t.test("name and relation create, update, delete records use their own IDs", async () => {
    const first = await villages.create({ ...input, name_ar: "first" }, actor.id);
    const second = await villages.create({ ...input, name_ar: "second" }, actor.id);

    await assert.rejects(geography.saveName(first.id, { name: "create rollback", language: "en", name_type: "alternative" }, 2_147_483_647));
    assert.equal(await prisma.villageName.count({ where: { village_id: first.id } }), 0);
    const name = await geography.saveName(first.id, { name: "old name", language: "en", name_type: "alternative", notes: null }, actor.id);
    const nameCreate = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "VillageName", entity_id: name.id, action: "CREATE" } });
    assert.equal(nameCreate.user_id, actor.id);
    assert.equal((nameCreate.new_values as Record<string, unknown>).notes, null);
    const updatedName = await geography.saveName(first.id, { name: "new name" }, actor.id, name.id);
    assert.equal(updatedName.name, "new name");
    const nameUpdate = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "VillageName", entity_id: name.id, action: "UPDATE" } });
    assert.equal((nameUpdate.old_values as Record<string, unknown>).name, "old name");
    assert.equal((nameUpdate.old_values as Record<string, unknown>).notes, null);
    assert.equal((nameUpdate.new_values as Record<string, unknown>).name, "new name");
    await assert.rejects(geography.saveName(first.id, { name: "must rollback" }, 2_147_483_647, name.id));
    assert.equal((await prisma.villageName.findUniqueOrThrow({ where: { id: name.id } })).name, "new name");
    await geography.deleteName(first.id, name.id, actor.id);
    assert.ok(await prisma.auditLog.findFirst({ where: { entity_type: "VillageName", entity_id: name.id, action: "DELETE", user_id: actor.id } }));

    await assert.rejects(geography.createNeighbor(first.id, { related_village_id: second.id, relation_type: "nearby" }, 2_147_483_647));
    assert.equal(await prisma.villageRelation.count(), 0);
    const relation = await geography.createNeighbor(first.id, { related_village_id: second.id, relation_type: "nearby", distance_km: 1.25, notes: null }, actor.id);
    const relationCreate = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "VillageRelation", entity_id: relation.id, action: "CREATE" } });
    assert.equal(relationCreate.user_id, actor.id);
    assert.equal((relationCreate.new_values as Record<string, unknown>).notes, null);
    const relationAuditCount = await prisma.auditLog.count({ where: { entity_type: "VillageRelation", entity_id: relation.id } });
    await assert.rejects(
      geographyRepository.createNeighbor(second.id, { related_village_id: first.id, relation_type: "nearby" }, actor.id),
      (error: unknown) => error instanceof GeographyError && error.status === 409 && error.code === "CONFLICT",
    );
    assert.equal(await prisma.villageRelation.count({ where: { OR: [{ village_id: first.id, related_village_id: second.id }, { village_id: second.id, related_village_id: first.id }] } }), 1);
    assert.equal(await prisma.auditLog.count({ where: { entity_type: "VillageRelation", entity_id: relation.id } }), relationAuditCount);
    await geography.changeNeighbor(first.id, relation.id, actor.id, { notes: "updated" });
    const relationUpdate = await prisma.auditLog.findFirstOrThrow({ where: { entity_type: "VillageRelation", entity_id: relation.id, action: "UPDATE" } });
    assert.equal((relationUpdate.old_values as Record<string, unknown>).distance_km, "1.25");
    assert.equal((relationUpdate.old_values as Record<string, unknown>).notes, null);
    assert.equal((relationUpdate.new_values as Record<string, unknown>).notes, "updated");
    await assert.rejects(geography.changeNeighbor(first.id, relation.id, 2_147_483_647, { notes: "must rollback" }));
    assert.equal((await prisma.villageRelation.findUniqueOrThrow({ where: { id: relation.id } })).notes, "updated");
    await assert.rejects(geography.changeNeighbor(first.id, relation.id, 2_147_483_647));
    assert.ok(await prisma.villageRelation.findUnique({ where: { id: relation.id } }));
    await geography.changeNeighbor(first.id, relation.id, actor.id);
    assert.ok(await prisma.auditLog.findFirst({ where: { entity_type: "VillageRelation", entity_id: relation.id, action: "DELETE", user_id: actor.id } }));
  });
});
