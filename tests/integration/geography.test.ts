import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { execFileSync } from 'node:child_process';
import { applySeed, inspectSeed, dataset } from '../../prisma/pilot/west-bank';
import descriptions from '../../prisma/data/west-bank-locality-descriptions.json';
import { createIntegrationAdmin } from '../helpers/integration-auth';
import { PrismaVillageRepository } from '../../src/modules/villages/repositories/village.repository';

test('PostgreSQL geography API and existing village API', async t => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url && /^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname), 'Run npm run test:integration to use a fresh isolated database.');
  assert.equal(process.env.DATABASE_URL, url);
  const { prisma } = await import('../../src/shared/prisma.js');
  const admin = await createIntegrationAdmin(prisma);
  const { app } = await import('../../src/server.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const request = async (path: string, method = 'GET', body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...admin.headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  // The real server mounts writes based on the environment set by the runner.
  try {
    const area = await prisma.administrativeArea.create({ data: { name_ar: 'Test area', area_type: 'governorate' } });
    await prisma.administrativeArea.create({ data: { name_ar: 'District', area_type: 'district' } });
    let a = 0, b = 0, nameId = 0, relationId = 0;
    await t.test('existing create, update, get, search, filter, sort and pagination', async () => {
      const first = await request('/villages', 'POST', { name_ar: 'Fixture A', name_en: 'Fixture A', governorate_id: area.id, elevation: -10, land_area: 1.25, name_origin: 'Synthetic origin', location_description: 'Synthetic description', local_administration: 'Synthetic council', latitude: 0, longitude: 0 });
      assert.equal(first.status, 201); a = first.body.data.id;
      assert.equal(await prisma.auditLog.count({ where: { action: 'CREATE', entity_type: 'Village', entity_id: a } }), 1);
      const second = await request('/villages', 'POST', { name_ar: 'Fixture B', governorate_id: area.id });
      assert.equal(second.status, 201); b = second.body.data.id;
      const updated = await request(`/villages/${a}`, 'PATCH', { elevation: 0, land_area: 0 });
      assert.equal(updated.status, 200); assert.equal(updated.body.elevation, 0); assert.equal(updated.body.land_area, 0);
      assert.equal((await request(`/villages/${a}`)).status, 200);
      const list = await request(`/villages?search=Fixture&governorate_id=${area.id}&sort=name_en&order=asc&page=1&limit=1`);
      assert.equal(list.status, 200); assert.equal(list.body.pagination.total, 2); assert.equal(list.body.data.length, 1);
      const missingArea = await request('/villages', 'POST', { name_ar: 'Bad', governorate_id: 2147483647 });
      assert.equal(missingArea.status, 400);
      assert.deepEqual(missingArea.body, {
        status: 'error',
        error: { code: 'HTTP_ERROR', message: 'Administrative area does not exist.', details: null },
      });

      const villageCountBeforeAuditFailure = await prisma.village.count();
      const auditCountBeforeFailure = await prisma.auditLog.count();
      const repository = new PrismaVillageRepository(prisma);
      await assert.rejects(
        repository.create({ name_ar: 'Synthetic audit rollback', governorate_id: area.id }, 2147483647),
        (error: any) => error?.code === 'P2003' && !String(error?.message).includes('Villages_administrative_area_id_fkey'),
      );
      assert.equal(await prisma.village.count(), villageCountBeforeAuditFailure, 'audit FK failure rolls back village insert');
      assert.equal(await prisma.auditLog.count(), auditCountBeforeFailure, 'failed audit leaves no audit row');
      assert.equal((await request(`/villages/${a}`, 'PATCH', { land_area: -1 })).status, 400);
    });
    await t.test('governorates excludes districts', async () => { const r = await request('/governorates'); assert.equal(r.status, 200); assert.equal(r.body.length, 1); assert.equal(r.body[0].id, area.id); });
    await t.test('name CRUD, source validation, duplicate protection and scope', async () => {
      const path = `/villages/${a}/names`;
      for (const body of [{}, { name: 'x', language: 2, name_type: 'Alternative' }, { name: ' ', language: 'ar', name_type: 'Alternative' }]) assert.equal((await request(path, 'POST', body)).status, 400);
      const input = { name: 'Fixture alias', language: 'en', name_type: 'Alternative' };
      assert.equal((await request(path, 'POST', { ...input, source_id: 2147483647 })).status, 400);
      const source = await prisma.source.create({ data: { title: 'Synthetic test source' } });
      const r = await request(path, 'POST', { ...input, source_id: source.id }); assert.equal(r.status, 201); nameId = r.body.id;
      assert.equal((await request(path, 'POST', { ...input, name: ' fixture ALIAS ' })).status, 409);
      assert.equal((await request(path)).body.length, 1);
      assert.equal((await request(`${path}/${nameId}`, 'PATCH', { notes: 'fixture', source_id: null })).status, 200);
      assert.equal((await request(`${path}/${nameId}`, 'PATCH', { source_id: 2147483647 })).status, 400);
      assert.equal((await request(`/villages/${b}/names/${nameId}`, 'PATCH', { name: 'other' })).status, 404);
      const parallel = await Promise.all([request(path, 'POST', { ...input, name: 'Concurrent' }), request(path, 'POST', { ...input, name: 'Concurrent' })]);
      assert.deepEqual(parallel.map(r => r.status).sort(), [201, 409]);
      assert.equal((await request(`${path}/${nameId}`, 'PATCH', { name: 'Concurrent' })).status, 409);
    });
    await t.test('neighbor create, invalid distances, self, duplicates and reverse orientation', async () => {
      const path = `/villages/${a}/neighbors`;
      const input = { related_village_id: b, relation_type: 'nearby', distance_km: 0 };
      for (const distance_km of [-1, '2', 0.001, 1000000]) assert.equal((await request(path, 'POST', { ...input, distance_km })).status, 400);
      assert.equal((await request(path, 'POST', { ...input, related_village_id: a })).status, 400);
      assert.equal((await request(path, 'POST', { ...input, related_village_id: 2147483647 })).status, 404);
      const r = await request(path, 'POST', input); assert.equal(r.status, 201); relationId = r.body.id; assert.equal(r.body.related_village.name_ar, 'Fixture B');
      assert.equal((await request(path, 'POST', input)).status, 409);
      assert.equal((await request(`/villages/${b}/neighbors`, 'POST', { ...input, related_village_id: a })).status, 409);
      assert.equal((await request(`/villages/${b}/neighbors`)).body.length, 1);
      assert.equal((await request(`/villages/${b}/neighbors/${relationId}`, 'PATCH', { distance_km: null, notes: 'fixture' })).status, 200);
      assert.equal((await request(`${path}/${relationId}`, 'PATCH', { related_village_id: b })).status, 400);
      // Exercise the actual unordered-pair constraint independently of the pre-check.
      await assert.rejects(prisma.villageRelation.create({ data: { village_id: b, related_village_id: a, relation_type: 'test' } }), (e: any) => e.code === 'P2002');
    });
    await t.test('complete geography and missing IDs', async () => {
      const r = await request(`/villages/${a}/geography`); assert.equal(r.status, 200); assert.equal(r.body.governorate_id, area.id); assert.equal(r.body.administrative_area.id, area.id); assert.equal(r.body.names.length, 2); assert.equal(r.body.neighbors.length, 1); assert.equal(r.body.elevation, 0);
      assert.equal(r.body.name_origin, 'Synthetic origin'); assert.equal(r.body.location_description, 'Synthetic description'); assert.equal(r.body.local_administration, 'Synthetic council'); assert.equal(r.body.latitude, 0); assert.equal(r.body.longitude, 0); assert.equal(r.body.land_area, 0); assert.equal(r.body.name_en, 'Fixture A');
      for (const suffix of ['names', 'neighbors', 'geography']) { assert.equal((await request(`/villages/2147483647/${suffix}`)).status, 404); assert.equal((await request(`/villages/no/${suffix}`)).status, 400); }
    });
    await t.test('deletions remove only child records', async () => {
      assert.equal((await request(`/villages/${a}/names/${nameId}`, 'DELETE')).status, 204);
      assert.equal((await request(`/villages/${a}/names/${nameId}`, 'DELETE')).status, 404);
      assert.equal((await request(`/villages/${b}/neighbors/${relationId}`, 'DELETE')).status, 204);
      assert.equal(await prisma.village.count(), 2);
    });
    await t.test('Arabic is trimmed without losing characters; stable sorts and pagination', async () => {
      const ids: number[] = [];
      try {
        for (let i = 0; i < 2; i++) {
          const result = await request('/villages', 'POST', { name_ar: '  قرية اختبار توأم  ', name_en: '  Synthetic twin  ', governorate_id: area.id, latitude: 0, elevation: -430 });
          assert.equal(result.status, 201); ids.push(result.body.data.id);
          assert.equal(result.body.data.name_ar, 'قرية اختبار توأم'); assert.equal(result.body.data.name_en, 'Synthetic twin');
          assert.equal(result.body.data.latitude, 0); assert.equal(result.body.data.elevation, -430);
        }
        const query = `/villages?search=${encodeURIComponent('قرية اختبار توأم')}&sort=name_ar&order=desc`;
        const sorted = await request(query); assert.deepEqual(sorted.body.data.map((v: { id: number }) => v.id), ids);
        const second = await request(`${query}&page=2&limit=1`); assert.equal(second.body.data[0].id, ids[1]); assert.equal(second.body.pagination.totalPages, 2);
        const empty = await request(`${query}&page=3&limit=1`); assert.deepEqual(empty.body.data, []); assert.equal(empty.body.pagination.total, 2);
        const blank = await request('/villages?search=%20%20'); assert.equal(blank.status, 200);
      } finally { await prisma.village.deleteMany({ where: { id: { in: ids } } }); }
    });
    await t.test('source IDs survive reads; source removal sets null; ownership protects names and relations', async () => {
      const third = await prisma.village.create({ data: { name_ar: 'Synthetic unrelated', administrative_area_id: area.id } });
      const source = await prisma.source.create({ data: { title: 'Synthetic provenance fixture; not a real reference' } });
      let aliasId = 0, edgeId = 0;
      try {
        const created = await request(`/villages/${a}/names`, 'POST', { name: '  اسم اختبار إضافي  ', language: 'ar', name_type: 'Alternative', source_id: source.id });
        assert.equal(created.status, 201); aliasId = created.body.id; assert.equal(created.body.name, 'اسم اختبار إضافي'); assert.equal(created.body.source_id, source.id);
        const names = await request(`/villages/${a}/names`); assert.equal(names.body.find((n: { id: number }) => n.id === aliasId).source_id, source.id);
        const geography = await request(`/villages/${a}/geography`); assert.equal(geography.body.names.find((n: { id: number }) => n.id === aliasId).source_id, source.id);
        assert.equal((await request(`/villages/${b}/names/${aliasId}`, 'DELETE')).status, 404);
        assert.ok(await prisma.villageName.findUnique({ where: { id: aliasId } }));
        const pair = await Promise.all([
          request(`/villages/${a}/neighbors`, 'POST', { related_village_id: b, relation_type: 'fixture' }),
          request(`/villages/${b}/neighbors`, 'POST', { related_village_id: a, relation_type: 'fixture' }),
        ]);
        assert.deepEqual(pair.map(result => result.status).sort(), [201, 409]); edgeId = pair.find(result => result.status === 201)!.body.id;
        assert.equal(pair.find(result => result.status === 409)!.body.error.code, 'CONFLICT');
        assert.equal(await prisma.villageRelation.count({ where: { OR: [{ village_id: a, related_village_id: b }, { village_id: b, related_village_id: a }] } }), 1);
        assert.equal(await prisma.auditLog.count({ where: { entity_type: 'VillageRelation', entity_id: edgeId, action: 'CREATE' } }), 1);
        assert.equal((await prisma.auditLog.findFirstOrThrow({ where: { entity_type: 'VillageRelation', entity_id: edgeId, action: 'CREATE' } })).user_id, admin.user.id);
        assert.equal((await request(`/villages/${a}/neighbors`, 'POST', { related_village_id: b, relation_type: 'duplicate' })).status, 409);
        assert.equal((await request(`/villages/${b}/neighbors`, 'POST', { related_village_id: a, relation_type: 'duplicate' })).status, 409);
        for (const method of ['PATCH', 'DELETE']) assert.equal((await request(`/villages/${third.id}/neighbors/${edgeId}`, method, method === 'PATCH' ? { notes: 'wrong scope' } : undefined)).status, 404);
        assert.ok(await prisma.villageRelation.findUnique({ where: { id: edgeId } }));
        await prisma.source.delete({ where: { id: source.id } });
        const cleared = await request(`/villages/${a}/names`); assert.equal(cleared.body.find((n: { id: number }) => n.id === aliasId).source_id, null);
        assert.equal((await request(`/villages/${a}/names/${aliasId}`, 'PATCH', { source_id: source.id })).status, 400);
        // Exercise an actual foreign-key race result without relying on a mocked error.
        await assert.rejects(prisma.villageName.create({ data: { village_id: a, name: 'invalid reference fixture', language: 'en', name_type: 'Alternative', source_id: source.id } }), (error: any) => error.code === 'P2003');
      } finally {
        if (aliasId) await prisma.villageName.deleteMany({ where: { id: aliasId } });
        if (edgeId) await prisma.villageRelation.deleteMany({ where: { id: edgeId } });
        await prisma.source.deleteMany({ where: { id: source.id } });
        await prisma.village.delete({ where: { id: third.id } });
      }
    });
    await t.test('empty, malformed, unsupported and overflowing requests return client errors', async () => {
      for (const input of [null, {}, [], { name_ar: 'x', governorate_id: area.id, source_id: 1 }, { name_ar: 'x', governorate_id: 2147483648 }]) assert.equal((await request('/villages', 'POST', input)).status, 400);
      assert.equal((await request(`/villages/${a}`, 'PATCH', {})).status, 400);
      assert.equal((await request(`/villages/${a}`, 'PATCH', { governorate_id: 2147483648 })).status, 400);
      for (const method of ['GET', 'PATCH']) assert.equal((await request('/villages/2147483648', method, method === 'PATCH' ? { elevation: 0 } : undefined)).status, 400);
      for (const query of ['page=0', 'limit=101', 'page=2147483647&limit=100', 'sort=notes', 'order=DESC', 'search=a&search=b']) assert.equal((await request(`/villages?${query}`)).status, 400);
      for (const resource of ['names', 'neighbors']) assert.equal((await request(`/villages/${a}/${resource}/1`, 'PATCH', {})).status, 400);
      const malformed = await fetch(base + '/villages', { method: 'POST', headers: { 'Content-Type': 'application/json', ...admin.headers }, body: '{' });
      assert.equal(malformed.status, 400); assert.equal((await malformed.json()).error.code, 'VALIDATION_ERROR');
    });
    await t.test('conditional village DELETE protects dependencies and deletes only an isolated fixture', async () => {
      const fixture = await prisma.village.create({ data: { name_ar: 'Disposable delete fixture', administrative_area_id: area.id } });
      const name = await prisma.villageName.create({ data: { village_id: fixture.id, name: 'Disposable alias', language: 'en', name_type: 'Alternative' } });
      assert.equal((await request(`/villages/${fixture.id}`, 'DELETE')).status, 409);
      assert.ok(await prisma.village.findUnique({ where: { id: fixture.id } }));
      await prisma.villageName.delete({ where: { id: name.id } });
      assert.equal((await request(`/villages/${fixture.id}`, 'DELETE')).status, 204);
      assert.equal((await request(`/villages/${fixture.id}`, 'DELETE')).status, 404);
      assert.equal((await request(`/villages/${fixture.id}`)).status, 404);
      assert.equal(await prisma.village.count(), 2);
    });
    await t.test('pilot seed is idempotent and preserves existing villages', async () => {
      // CLI never accepts an isolated DB override; test the same transaction core
      // only after the runner-owned database assertion at the start of this file.
      for (const [ar, en, names] of [
        ['نابلس', 'Nablus', [['بيت فوريك', 'Beit Furik'], ['جماعين', "Jamma'in"], ['حوارة', 'Huwara']]],
        ['قلقيلية', 'Qalqilya', [['إماتين', 'Immatin']]]
      ] as const) {
        const parent = await prisma.administrativeArea.create({ data: { name_ar: ar, name_en: en, area_type: 'governorate' } });
        for (const [name_ar, name_en] of names) await prisma.village.create({ data: { name_ar, name_en, administrative_area_id: parent.id, latitude: 0, elevation: -10, description: 'Synthetic existing value' } });
      }
      const prior = await prisma.village.findMany({ orderBy: { id: 'asc' } });
      const priorNames = await prisma.villageName.findMany({ orderBy: { id: 'asc' } });
      const priorRelations = await prisma.villageRelation.findMany({ orderBy: { id: 'asc' } });
      const readPlan = await prisma.$transaction(async tx => { await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY'); return inspectSeed(tx); });
      assert.equal(readPlan.report.proposedAdditions.villages.length, 29);
      assert.equal(readPlan.report.proposedAdditions.governorates.length, 9);
      assert.deepEqual(await prisma.village.findMany({ orderBy: { id: 'asc' } }), prior);
      const run = () => prisma.$transaction(tx => applySeed(tx), { timeout: 20000 });
      await assert.rejects(prisma.$transaction(async tx => { await applySeed(tx); throw new Error('Synthetic interruption before commit'); }, { timeout: 20000 }), /Synthetic interruption/);
      assert.deepEqual(await prisma.village.findMany({ orderBy: { id: 'asc' } }), prior);
      assert.equal(await prisma.administrativeArea.count({ where: { area_type: 'governorate' } }), 3);
      await run();
      const once = await prisma.village.findMany({ orderBy: { id: 'asc' } });
      await Promise.all([run(), run()]);
      assert.deepEqual(await prisma.village.findMany({ orderBy: { id: 'asc' } }), once);
      assert.equal(await prisma.village.count(), 35); // 33 selected + 2 unrelated fixtures
      assert.equal(await prisma.administrativeArea.count({ where: { area_type: 'governorate' } }), 12);
      assert.deepEqual(await prisma.village.findMany({ where: { id: { in: prior.map(v => v.id) } }, orderBy: { id: 'asc' } }), prior);
      const after = await prisma.$transaction(tx => inspectSeed(tx));
      assert.deepEqual(after.conflicts, []);
      for (const g of after.governorates) assert.equal(after.localities.filter(l => l.item.governorate === g.item.key && l.existing?.administrative_area_id === g.existing?.id).length, 3);
      const created = once.filter(v => !prior.some(p => p.id === v.id));
      for (const row of created) {
        for (const field of ['name_origin', 'local_administration', 'latitude', 'longitude', 'elevation', 'land_area'] as const) assert.equal(row[field], null);
        const locality=dataset.localities.find(l=>l.name_ar===row.name_ar)!;
        assert.equal(row.description,descriptions.revisions.find(r=>r.pcbsCode===locality.pcbsCode)!.after);
      }
      assert.deepEqual(await prisma.villageName.findMany({ orderBy: { id: 'asc' } }), priorNames);
      assert.deepEqual(await prisma.villageRelation.findMany({ orderBy: { id: 'asc' } }), priorRelations);
      assert.equal(dataset.localities.length - 4, created.length);
      // Explicit strict CLI rejection, even when --apply is requested.
      assert.throws(() => execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed-pilot.ts', '--apply'], { env: { ...process.env, PILOT_DATABASE_URL: url }, stdio: 'pipe' }));
    });
    await t.test('pilot rejects duplicate and wrong-governorate records without partial inserts', async () => {
      const nablus = await prisma.administrativeArea.findFirstOrThrow({ where: { name_ar: 'نابلس' } });
      const duplicate = await prisma.village.create({ data: { name_ar: 'بيت فوريك', name_en: 'Beit Furik', administrative_area_id: nablus.id } });
      const snapshot = await prisma.village.findMany({ orderBy: { id: 'asc' } });
      await assert.rejects(prisma.$transaction(tx => applySeed(tx)), /Pilot conflicts/);
      assert.deepEqual(await prisma.village.findMany({ orderBy: { id: 'asc' } }), snapshot);
      await prisma.village.delete({ where: { id: duplicate.id } });
      const jit = await prisma.village.findFirstOrThrow({ where: { name_en: 'Jit' } });
      await prisma.village.update({ where: { id: jit.id }, data: { administrative_area_id: nablus.id } });
      await assert.rejects(prisma.$transaction(tx => applySeed(tx)), /Pilot conflicts/);
      await prisma.village.update({ where: { id: jit.id }, data: { administrative_area_id: jit.administrative_area_id } });
    });
    await t.test('pilot leaves real-style existing aliases, IDs and non-null fields untouched', async () => {
      const old = await prisma.village.findFirstOrThrow({ where: { name_ar: 'حوارة' } });
      await prisma.village.update({ where: { id: old.id }, data: { name_en: 'Huwara', latitude: 0, elevation: -10, description: 'Synthetic existing description' } });
      const qalqilya = await prisma.administrativeArea.findFirstOrThrow({ where: { name_ar: 'قلقيلية' } });
      await prisma.administrativeArea.update({ where: { id: qalqilya.id }, data: { name_en: 'Qalqilya' } });
      const before = await prisma.village.findUniqueOrThrow({ where: { id: old.id } });
      const beforeArea = await prisma.administrativeArea.findUniqueOrThrow({ where: { id: qalqilya.id } });
      await prisma.$transaction(tx => applySeed(tx));
      assert.deepEqual(await prisma.village.findUniqueOrThrow({ where: { id: old.id } }), before);
      assert.deepEqual(await prisma.administrativeArea.findUniqueOrThrow({ where: { id: qalqilya.id } }), beforeArea);
    });
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); await prisma.$disconnect(); }
});
