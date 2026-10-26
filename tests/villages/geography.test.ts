import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { geographyInput, positiveId } from '../../src/modules/villages/validators/geography.validator';
import { GeographyService } from '../../src/modules/villages/services/geography.service';
import type { GeographyRepository } from '../../src/modules/villages/repositories/geography.repository';
import { createGeographyRouter } from '../../src/modules/villages/routes/geography.routes';
import { geographyErrorHandler } from '../../src/modules/villages/controllers/geography.controller';
import { validateCreateVillage } from '../../src/modules/villages/validators/village.validator';
import { validateUpdateVillage } from '../../src/modules/villages/validators/village-update.validator';

test('geography input validation and normalization', () => {
  assert.deepEqual(geographyInput({ name: ' x ', language: 'ar', name_type: 'Former' }, 'names'), { name: 'x', language: 'ar', name_type: 'Former' });
  assert.deepEqual(geographyInput({ source_id: null }, 'names', true), { source_id: null });
  for (const body of [null, [], {}, { name: '' }, { name: 'x', language: 'ar', name_type: 2 }, { source_id: -1 }, { unknown: 1 }]) assert.throws(() => geographyInput(body, 'names'));
  for (const distance_km of [-1, Infinity, NaN, '1', 1.001, 1000000]) assert.throws(() => geographyInput({ related_village_id: 2, relation_type: 'nearby', distance_km }, 'neighbors'));
  assert.equal(geographyInput({ related_village_id: 2, relation_type: 'nearby', distance_km: 0 }, 'neighbors').distance_km, 0);
  assert.throws(() => geographyInput({ related_village_id: 2 }, 'neighbors', true));
  for (const id of ['0', '-1', '1.5', '2147483648', 'x', ['1']]) assert.throws(() => positiveId(id));
  assert.equal(positiveId('12'), 12);
});
test('village elevation and land area rules preserve valid zero and negative elevation', () => {
  assert.ok(validateCreateVillage({ name_ar: 'x', governorate_id: 1, elevation: -100, land_area: 0 }).valid);
  for (const body of [{ elevation: 1.5 }, { elevation: null }, { land_area: -1 }, { land_area: 0.001 }, { land_area: Infinity }]) assert.equal(validateUpdateVillage(body).valid, false);
});
test('service enforces village, source, pair and resource ownership rules', async () => {
  const repo = {
    village: async (id: number) => id < 3 ? { id } : null,
    source: async () => null,
    pair: async () => ({ id: 1 }),
    neighbor: async () => null,
    geography: async () => null,
  } as unknown as GeographyRepository;
  const service = new GeographyService(repo);
  await assert.rejects(service.names(3), { status: 404 });
  await assert.rejects(service.geography(1), { status: 404 });
  await assert.rejects(service.saveName(1, { source_id: 1 }), { status: 400 });
  await assert.rejects(service.createNeighbor(1, { related_village_id: 1, relation_type: 'nearby' }), { status: 400 });
  await assert.rejects(service.createNeighbor(1, { related_village_id: 2, relation_type: 'nearby' }), { status: 409 });
  await assert.rejects(service.changeNeighbor(1, 99, { notes: 'x' }), { status: 404 });
});
test('new writes stay disabled in production and errors are structured', async () => {
  const before = process.env.NODE_ENV; process.env.NODE_ENV = 'production';
  const service = { governorates: async () => { throw { code: 'P2003' }; }, geography: async () => { throw { code: 'P2002' }; }, names: async () => { throw { code: 'P2025' }; } } as unknown as GeographyService;
  const app = express(); app.use(express.json()); app.use('/api/v1', createGeographyRouter(service, true)); app.use(geographyErrorHandler);
  if (before === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before;
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  try {
    assert.equal((await fetch(base + '/villages/1/names', { method: 'POST' })).status, 404);
    for (const [path, status] of [['/governorates', 409], ['/villages/1/geography', 409], ['/villages/1/names', 404], ['/villages/no/names', 400]] as const) {
      const r = await fetch(base + path); assert.equal(r.status, status); assert.ok((await r.json()).error.code);
    }
    const badJson = await fetch(base + '/villages/1/names', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(badJson.status, 400);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});

test('local geography guard protects each write without intercepting sibling routes or reads', async () => {
  const before = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  let writes = 0;
  const write = async () => { writes++; return { id: 1 }; };
  const service = { saveName: write, deleteName: write, createNeighbor: write, changeNeighbor: write, names: async () => [] } as unknown as GeographyService;
  const app = express();
  app.use(express.json());
  // Test-only peer substitution; every real connection stays on loopback.
  app.use((req, _res, next) => {
    Object.defineProperty(req.socket, 'remoteAddress', { configurable: true, value: req.headers['x-test-local'] === 'true' ? '127.0.0.1' : '203.0.113.10' });
    next();
  });
  try { app.use('/api/v1', createGeographyRouter(service, true)); }
  finally { if (before === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = before; }
  app.post('/api/v1/sibling', (_req, res) => { res.status(201).json({ ok: true }); });
  app.use(geographyErrorHandler);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const cases = [
    ['POST', '/villages/1/names', { name: 'Example', language: 'en', name_type: 'alternative' }, 201],
    ['PATCH', '/villages/1/names/1', { notes: 'Example' }, 200],
    ['DELETE', '/villages/1/names/1', undefined, 204],
    ['POST', '/villages/1/neighbors', { related_village_id: 2, relation_type: 'nearby' }, 201],
    ['PATCH', '/villages/1/neighbors/1', { notes: 'Example' }, 200],
    ['DELETE', '/villages/1/neighbors/1', undefined, 204],
  ] as const;
  try {
    for (const [method, path, body] of cases) {
      const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      assert.equal(response.status, 403, method + ' ' + path);
      assert.equal((await response.json()).error.code, 'FORBIDDEN');
    }
    assert.equal(writes, 0);
    assert.equal((await fetch(base + '/sibling', { method: 'POST' })).status, 201);
    assert.equal((await fetch(base + '/villages/1/names')).status, 200);
    for (const [method, path, body, status] of cases) {
      const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'x-test-local': 'true' }, body: body === undefined ? undefined : JSON.stringify(body) });
      assert.equal(response.status, status, method + ' ' + path);
      await response.arrayBuffer();
    }
    assert.equal(writes, 6);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});
