import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { execFileSync } from 'node:child_process';

test('PostgreSQL geography API and existing village API', async t => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url && /^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname), 'Run npm run test:integration to use a fresh isolated database.');
  assert.equal(process.env.DATABASE_URL, url);
  const { prisma } = await import('../../src/shared/prisma.js');
  const { app } = await import('../../src/server.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const request = async (path: string, method = 'GET', body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  // The real server mounts writes based on the environment set by the runner.
  try {
    const area = await prisma.administrativeArea.create({ data: { name_ar: 'Test area', area_type: 'governorate' } });
    await prisma.administrativeArea.create({ data: { name_ar: 'District', area_type: 'district' } });
    let a = 0, b = 0, nameId = 0, relationId = 0;
    await t.test('existing create, update, get, search, filter, sort and pagination', async () => {
      const first = await request('/villages', 'POST', { name_ar: 'Fixture A', name_en: 'Fixture A', governorate_id: area.id, elevation: -10, land_area: 1.25, name_origin: 'Synthetic origin', location_description: 'Synthetic description', local_administration: 'Synthetic council', latitude: 0, longitude: 0 });
      assert.equal(first.status, 201); a = first.body.id;
      const second = await request('/villages', 'POST', { name_ar: 'Fixture B', governorate_id: area.id });
      assert.equal(second.status, 201); b = second.body.id;
      const updated = await request(`/villages/${a}`, 'PATCH', { elevation: 0, land_area: 0 });
      assert.equal(updated.status, 200); assert.equal(updated.body.elevation, 0); assert.equal(updated.body.land_area, 0);
      assert.equal((await request(`/villages/${a}`)).status, 200);
      const list = await request(`/villages?search=Fixture&governorate_id=${area.id}&sort=name_en&order=asc&page=1&limit=1`);
      assert.equal(list.status, 200); assert.equal(list.body.pagination.total, 2); assert.equal(list.body.data.length, 1);
      assert.equal((await request('/villages', 'POST', { name_ar: 'Bad', governorate_id: 2147483647 })).status, 409);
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
    await t.test('pilot seed is idempotent and preserves existing villages', async () => {
      for (let i = 0; i < 2; i++) execFileSync(process.execPath, ['--import', 'tsx', 'prisma/seed-pilot.ts'], { env: process.env, stdio: 'pipe' });
      assert.equal(await prisma.village.count(), 6);
      assert.equal(await prisma.administrativeArea.count({ where: { area_type: 'governorate' } }), 3);
      assert.ok(await prisma.village.findUnique({ where: { id: a } }));
    });
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); await prisma.$disconnect(); }
});
