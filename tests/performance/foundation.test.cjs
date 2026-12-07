const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, mkdtempSync, rmSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const YAML = require('yaml');
const { assertOwnedDatabase } = require('./fixture.cjs');
const { createApiLifecycle, createProcessLifecycle, stopApiProcess, stopBothAndDrop, stopChildProcess } = require('./process-cleanup.cjs');
const {
  assertLoopbackApiUrl, createSyntheticAdmin, dropOwnedDatabase, k6Environment,
  localAdminUrl, loginForRead, preflightResponseMatches, randomTestPassword, recordFailureRead, recordFailureStage, runnerErrorMessage, serverEnvironment,
} = require('./run-read.cjs');
const { createdIdIsValid, finishLogStream, recordFailureOperation, recordFailureStage: recordWriteFailureStage, saveStageTimingSummary, updatedVillageIsValid } = require('./run-write.cjs');
const { validateStageTimingSummary } = require('./run-write.cjs');
const { observePg, explainSelect } = require('./observe-pg.cjs');

test('diagnostic EXPLAIN accepts only one captured SELECT; mutation statements are refused', () => {
  assert.ok(explainSelect('SELECT id FROM "Villages" WHERE id=$1').startsWith('EXPLAIN (ANALYZE,'));
  for (const sql of ['DELETE FROM "Villages"', 'UPDATE "Villages" SET name_en=NULL', 'SELECT 1; DELETE FROM "Villages"', 'BEGIN']) assert.throws(() => explainSelect(sql));
});

test('pg observation preserves Promise/callback results, arguments, errors and restoration', async () => {
  const result = { rows: [{ id: 7 }] };
  const failure = Object.assign(new Error('synthetic observer failure'), { code: 'TEST_ONLY' });
  const seen = [];
  class Client {
    query(config, callback) {
      seen.push(config);
      if (callback) { callback(null, result); return undefined; }
      return config.text === 'FAIL' ? Promise.reject(failure) : Promise.resolve(result);
    }
  }
  class Pool {
    connect(callback) { if (callback) { callback(null,result); return undefined; } return Promise.resolve(result); }
  }
  const original = Client.prototype.query;
  const request = { queries: [], acquisitions: [] };
  const restore = observePg({ Client, Pool }, () => request);
  try {
    const config = { text: 'SELECT $1', values: [7] };
    assert.equal(await new Client().query(config), result);
    assert.equal(seen[0], config);
    await new Promise((resolve,reject) => new Client().query(config, (error,value) => { if (error) reject(error); else { assert.equal(value,result); resolve(); } }));
    assert.equal(await new Pool().connect(), result);
    await new Promise((resolve,reject) => new Pool().connect((error,value) => { if (error) reject(error); else { assert.equal(value,result); resolve(); } }));
    await assert.rejects(new Client().query({ text:'FAIL' }), error => error === failure);
    assert.equal(request.queries.length,3);
    assert.equal(request.queries.at(-1).errorCode,'TEST_ONLY');
    assert.deepEqual(request.queries[0].params,[7]);
    assert.equal(request.acquisitions.length,2);
  } finally { restore(); }
  assert.equal(Client.prototype.query, original);
});

test('the performance harness refuses remote targets and unowned database mutations', async () => {
  const { readLoadSettings, readSettings } = await import('./read-config.mjs');
  const valid = { PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', VILLAGE_IDS: '4,9', PERF_READ_TOKEN: 'test-only-token' };
  assert.equal(readSettings(valid).vus, 2);
  assert.equal(readLoadSettings(valid).seconds, 30);
  assert.throws(() => readSettings({ ...valid, PERF_READ_TOKEN: undefined }));
  for (const invalid of [{ PERF_ISOLATED: 'false' }, { BASE_URL: 'https://example.com/api/v1' }, { BASE_URL: 'http://127.0.0.1:3000/api/v1@external.example' }, { BASE_URL: 'http://127.0.0.1:99999/api/v1' }, { PERF_VUS: '6' }, { PERF_SECONDS: '61' }, { VILLAGE_IDS: '0' }]) assert.throws(() => readSettings({ ...valid, ...invalid }));
  assert.throws(() => localAdminUrl(undefined));
  assert.throws(() => localAdminUrl('postgresql://external.example/postgres'));
  assert.throws(() => localAdminUrl('postgresql://127.0.0.1/qaryati_db'));
  assert.throws(() => localAdminUrl('postgresql://127.0.0.1:5433/postgres'));
  assert.throws(() => localAdminUrl('postgresql://127.0.0.1:5432/postgres'));
  assert.throws(() => localAdminUrl('postgresql://127.0.0.1/postgres?host=external.example'));
  assert.equal(localAdminUrl('postgresql://127.0.0.1:55437/postgres').hostname, '127.0.0.1');
  assert.doesNotThrow(() => assertLoopbackApiUrl('http://127.0.0.1:3000/api/v1'));
  for (const url of ['https://127.0.0.1:3000/api/v1', 'http://localhost:3000/api/v1', 'http://127.0.0.1:3000/api/v1@external.example']) assert.throws(() => assertLoopbackApiUrl(url));
  const name = 'qaryati_perf_0123456789abcdef';
  assert.doesNotThrow(() => assertOwnedDatabase(`postgresql://127.0.0.1/${name}`, name));
  assert.throws(() => assertOwnedDatabase('postgresql://127.0.0.1/qaryati_db', 'qaryati_db'));
  assert.throws(() => assertOwnedDatabase('postgresql://127.0.0.1/qaryati_db', name));
});

test('failure metadata stores only an approved execution stage, never exception details', () => {
  const stages = [
    'database setup', 'fixture setup', 'admin setup', 'API startup',
    'login', 'preflight reads', 'k6 execution', 'cleanup',
  ];
  const metadata = {};
  recordFailureStage(metadata, 'login');
  assert.deepEqual(metadata, { failureStage: 'login' });

  const sensitiveFailure = new Error('synthetic-password synthetic.jwt.token postgresql://private');
  const rejectedMetadata = {};
  recordFailureStage(rejectedMetadata, sensitiveFailure.message);
  assert.deepEqual(rejectedMetadata, {});
  assert.ok(!JSON.stringify(metadata).includes(sensitiveFailure.message));
  assert.ok(!JSON.stringify(rejectedMetadata).includes('postgresql://'));

  const runner = readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8');
  for (const stage of stages) assert.ok(runner.includes(`'${stage}'`), `runner tracks ${stage}`);
  assert.match(runner, /catch \(error\) \{\s*recordFailureStage\(metadata, stage\);\s*runError = error;/);
  assert.match(runner, /if \(runError\) throw runError;/);
  assert.match(runner, /metadata\.failureStage\) recordFailureStage\(metadata, stage\)/);
});

test('failureRead accepts only the four fixed preflight read names', () => {
  for (const read of ['list', 'search', 'detail', 'geography']) {
    const metadata = {};
    recordFailureRead(metadata, read);
    assert.deepEqual(metadata, { failureRead: read });
  }

  for (const invalidRead of ['', '/villages/123', 'postgresql://private', 'synthetic.jwt.token']) {
    const metadata = {};
    recordFailureRead(metadata, invalidRead);
    assert.deepEqual(metadata, {});
  }

  const runner = readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8');
  assert.match(runner, /recordFailureRead\(metadata, name\);\s*const res = await fetch/);
  assert.match(runner, /delete metadata\.failureRead;/);
});

test('detail preflight validates the wrapped data.id safely', () => {
  const expectedId = 42;
  assert.equal(preflightResponseMatches('detail', 200, { data: { id: expectedId } }, expectedId), true);
  assert.equal(preflightResponseMatches('detail', 200, { id: expectedId }, expectedId), false);
  assert.equal(preflightResponseMatches('detail', 200, {}, expectedId), false);
  assert.equal(preflightResponseMatches('detail', 200, { data: {} }, expectedId), false);
  assert.equal(preflightResponseMatches('detail', 200, null, expectedId), false);
  assert.equal(preflightResponseMatches('detail', 404, { data: { id: expectedId } }, expectedId), false);
  assert.equal(preflightResponseMatches('geography', 200, { id: expectedId }, expectedId), true);

  const runner = readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8');
  assert.match(runner, /if \(read === 'detail'\) return body\?\.data\?\.id === expectedId;/);
});

test('synthetic Admin setup creates or reuses the admin role and stores only a password hash', async () => {
  const calls = [];
  const fakeClient = {
    async connect() {},
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith('INSERT INTO "Roles"')) return { rows: [] }; // Exercise the existing-role path.
      if (sql.startsWith('SELECT "id" FROM "Roles"')) return { rows: [{ id: 17 }] };
      return { rows: [] };
    },
    async end() {},
  };
  const plaintext = 'Synthetic-only-password-for-test';
  let hashInput;
  const credentials = await createSyntheticAdmin(
    'postgresql://127.0.0.1/qaryati_perf_0123456789abcdef',
    'qaryati_perf_0123456789abcdef',
    { createClient: () => fakeClient, randomPassword: () => plaintext, hashPassword: async value => { hashInput = value; return '$2b$12$synthetic-test-hash'; } },
  );
  assert.match(credentials.email, /^perf-admin-[a-f0-9]+@example\.test$/);
  assert.equal(hashInput, plaintext);
  const roleInsert = calls.find(call => call.sql.startsWith('INSERT INTO "Roles"'));
  assert.match(roleInsert.sql, /ON CONFLICT \("name"\) DO NOTHING/);
  assert.deepEqual(roleInsert.params.slice(0, 1), ['admin']);
  const userInsert = calls.find(call => call.sql.startsWith('INSERT INTO "Users"'));
  assert.equal(userInsert.params[2], '$2b$12$synthetic-test-hash');
  assert.ok(!userInsert.params.includes(plaintext));
  assert.equal(userInsert.params[3], 17);
});

test('synthetic benchmark password is generated from secure random bytes', () => {
  const first = randomTestPassword();
  const second = randomTestPassword();
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.match(require('node:fs').readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8'), /randomBytes\(32\)\.toString\('base64url'\)/);
});

test('synthetic Admin setup creates the admin role when it is absent', async () => {
  const calls = [];
  const fakeClient = {
    async connect() {},
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith('INSERT INTO "Roles"')) return { rows: [{ id: 29 }] };
      return { rows: [] };
    },
    async end() {},
  };
  const credentials = await createSyntheticAdmin(
    'postgresql://127.0.0.1/qaryati_perf_0123456789abcdef',
    'qaryati_perf_0123456789abcdef',
    { createClient: () => fakeClient, randomPassword: () => 'synthetic-test-password', hashPassword: async () => '$2b$12$synthetic-test-hash' },
  );
  assert.ok(credentials.password);
  assert.equal(calls.filter(call => call.sql.startsWith('SELECT "id" FROM "Roles"')).length, 0);
  assert.equal(calls.find(call => call.sql.startsWith('INSERT INTO "Users"')).params[3], 29);
});

test('authentication happens before preflight and the bounded k6 run', async () => {
  const calls = [];
  const token = await loginForRead('http://127.0.0.1:43210/api/v1', 'synthetic@example.test', 'synthetic-password', async (url, options) => {
    calls.push({ url, options });
    return { status: 200, async json() { return { data: { accessToken: 'ephemeral.test.token' } }; } };
  });
  assert.equal(token, 'ephemeral.test.token');
  assert.equal(calls[0].url, 'http://127.0.0.1:43210/api/v1/auth/login');
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body), { email: 'synthetic@example.test', password: 'synthetic-password' });
  await assert.rejects(loginForRead('https://example.test/api/v1', 'synthetic@example.test', 'synthetic-password', async () => { throw new Error('must not call network'); }));

  const source = require('node:fs').readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8');
  assert.ok(source.indexOf('readToken = await loginForRead') < source.indexOf("for (const { name, path: route } of paths)"));
  assert.ok(source.indexOf("for (const { name, path: route } of paths)") < source.indexOf("spawn('k6'"));
  assert.match(source, /headers: authorizationHeaders\(readToken\)/);
  const k6 = require('node:fs').readFileSync(path.join(__dirname, 'read.k6.js'), 'utf8');
  assert.match(k6, /headers: authorizationHeaders\(settings\.token\)/);
});

test('only the explicit ephemeral JWT reaches k6; credentials and secrets are redacted', () => {
  const password = 'temporary-password-secret';
  const env = { PATH: '/bin', DATABASE_URL: 'private-db', PERF_ADMIN_DATABASE_URL: 'private-admin', PERF_READ_TOKEN: 'inherited-token', PERF_PASSWORD: password, JWT_SECRET: 'private-jwt-secret', K6_CLOUD_TOKEN: 'private-cloud-token', K6_OUT: 'cloud', HTTP_PROXY: 'external' };
  assert.deepEqual(k6Environment(env, 'explicit-ephemeral-jwt'), { PATH: '/bin', PERF_READ_TOKEN: 'explicit-ephemeral-jwt' });
  assert.deepEqual(k6Environment(env), { PATH: '/bin' });
  assert.ok(!Object.values(k6Environment(env, 'explicit-ephemeral-jwt')).includes(password));
  const serverEnv = serverEnvironment(env, 'isolated-db-url', 'ephemeral-jwt-secret', 'random-nonexistent-dotenv-path');
  assert.equal(serverEnv.DATABASE_URL, 'isolated-db-url');
  assert.equal(serverEnv.JWT_SECRET, 'ephemeral-jwt-secret');
  assert.equal(serverEnv.DOTENV_CONFIG_PATH, 'random-nonexistent-dotenv-path');
  assert.equal(serverEnv.PERF_STAGE_TIMING, undefined, 'read/default API children never enable write-stage timing');
  assert.equal(serverEnvironment(env, 'isolated-db-url', 'ephemeral-jwt-secret', 'random-nonexistent-dotenv-path', true).PERF_STAGE_TIMING, '1');
  assert.equal(serverEnv.PERF_ADMIN_DATABASE_URL, undefined);
  assert.equal(serverEnv.K6_CLOUD_TOKEN, undefined);
  const errorPassword = 'synthetic-password-secret';
  const token = 'synthetic.jwt.secret';
  const safeError = runnerErrorMessage(new Error(`failed with ${errorPassword} ${token} postgresql://user:${errorPassword}@127.0.0.1/postgres`));
  assert.ok(!safeError.includes(errorPassword));
  assert.ok(!safeError.includes(token));
  assert.ok(!safeError.includes('postgresql://'));
  const runner = require('node:fs').readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8');
  assert.doesNotMatch(runner, /console\.(?:log|error)\([^\n]*(?:readToken|\.password)/);
});

test('village create stage timing is opt-in, bounded, summarized numerically, and emitted once', () => {
  const timingPath = path.join(__dirname, '../../dist/shared/performance/stage-timing.js');
  assert.ok(require('node:fs').existsSync(timingPath), 'run npm run build before performance foundation validation');
  const { createStageTimingCollector, villageCreateStages } = require(timingPath);
  assert.deepEqual(villageCreateStages, ['tx.village.create', 'createAuditLog', 'transaction', 'serviceCreate']);

  const previousFlag = process.env.PERF_STAGE_TIMING;
  delete process.env.PERF_STAGE_TIMING;
  const defaultCollector = createStageTimingCollector();
  assert.equal(defaultCollector.summary(), null, 'the default environment keeps timing disabled');
  if (previousFlag !== undefined) process.env.PERF_STAGE_TIMING = previousFlag;

  const disabled = createStageTimingCollector(false, 2);
  disabled.record('tx.village.create', 10);
  assert.equal(disabled.start(), null);
  assert.equal(disabled.summary(), null);
  let disabledOutput = '';
  assert.equal(disabled.emit(line => { disabledOutput += line; }), false);
  assert.equal(disabledOutput, '');

  const collector = createStageTimingCollector(true, 8);
  for (const value of [1, 2, 3, 4]) collector.record('tx.village.create', value);
  assert.deepEqual(collector.summary().stages['tx.village.create'], {
    count: 4, average: 2.5, p50: 2, p95: 4, max: 4,
  });
  let output = '';
  assert.equal(collector.emit(line => { output += line; }), true);
  assert.equal(collector.emit(line => { output += line; }), false);
  assert.equal(output.trim().split('\n').length, 1);
  assert.deepEqual(JSON.parse(output), collector.summary());

  const bounded = createStageTimingCollector(true, 3);
  for (const value of [1, 2, 3, 4]) bounded.record('tx.village.create', value);
  assert.equal(bounded.summary().stages['tx.village.create'].count, 4);
  assert.equal(bounded.retainedSampleCount('tx.village.create'), 3);
});

test('stage timing summary excludes the removed administrative area lookup', () => {
  const safe = { stages: { serviceCreate: { count: 2, average: 1.5, p50: 1, p95: 2, max: 2 } } };
  assert.deepEqual(validateStageTimingSummary(safe), safe);
  assert.equal(validateStageTimingSummary({ stages: { password: safe.stages.serviceCreate } }), null);
  assert.equal(validateStageTimingSummary({ stages: { transaction: { ...safe.stages.serviceCreate, token: 'secret' } } }), null);
  assert.equal(validateStageTimingSummary({ stages: { transaction: { ...safe.stages.serviceCreate, average: '1ms' } } }), null);
  assert.equal(validateStageTimingSummary({ stages: { transaction: { ...safe.stages.serviceCreate, count: 0 } } }), null);
  assert.equal(validateStageTimingSummary({ stages: { administrativeAreaExists: safe.stages.serviceCreate } }), null);

  const runner = readFileSync(path.join(__dirname, 'run-write.cjs'), 'utf8');
  const server = readFileSync(path.join(__dirname, 'server.cjs'), 'utf8');
  assert.doesNotMatch(runner, /'administrativeAreaExists'/);
  assert.match(runner, /onStageTimingSummary\(summary\)[\s\S]*?saveStageTimingSummary\(folder, summary\)/);
  assert.match(runner, /WARNING: API stage timing summary was not received/);
  assert.match(server, /server\.close\(async \(\) => \{[\s\S]*?if \(process\.env\.PERF_STAGE_TIMING === '1'\)/);
  assert.ok(server.indexOf("type: 'village-create-stage-timings'") < server.indexOf("type: 'api-shutdown-complete'") && server.indexOf("type: 'api-shutdown-complete'") < server.indexOf('process.disconnect()'));
  assert.match(server, /if \(stopping\) return/);
});

test('read and write run metadata separately records process exit and stream close', () => {
  for (const filename of ['run-read.cjs', 'run-write.cjs']) {
    const source = readFileSync(path.join(__dirname, filename), 'utf8');
    for (const field of ['k6Exited', 'k6Closed', 'apiExited', 'apiClosed']) {
      assert.ok(source.includes(`${field}: false`), `${filename} initializes ${field}`);
      assert.ok(source.includes(`metadata.${field} =`), `${filename} saves ${field}`);
    }
    assert.match(source, /cleanup\.k6Exited && cleanup\.k6Closed && cleanup\.apiExited && cleanup\.apiClosed/);
  }
});

test('runner API server is bound to IPv4 loopback only', () => {
  const server = require('node:fs').readFileSync(path.join(__dirname, 'server.cjs'), 'utf8');
  assert.match(server, /app\.listen\(0, '127\.0\.0\.1'/);
  assert.match(server, /assertOwnedDatabase\(databaseUrl, databaseName\)/);
});

test('cleanup drops only the exact database created by this runner', async () => {
  const name = 'qaryati_perf_0123456789abcdef';
  const url = `postgresql://127.0.0.1/${name}`;
  const queries = [];
  const admin = { async query(sql) { queries.push(sql); } };
  assert.equal(await dropOwnedDatabase(admin, url, name, false), false);
  assert.deepEqual(queries, []);
  assert.equal(await dropOwnedDatabase(admin, url, name, true), true);
  assert.deepEqual(queries, [`DROP DATABASE "${name}" WITH (FORCE)`]);
  await assert.rejects(dropOwnedDatabase(admin, 'postgresql://127.0.0.1/qaryati_db', name, true));
  assert.equal(queries.length, 1);
});

test('summary preserves actual measurements and represents missing data as unmeasured', async () => {
  const { authorizationHeaders, summarize } = await import('./read-config.mjs');
  const result = summarize({ metrics: {
    'read_duration_ms{endpoint:list}': { values: { avg: 12, 'p(95)': 20 } },
    'read_requests{endpoint:list}': { values: { count: 40, rate: 4 } },
    'read_errors{endpoint:list}': { values: { rate: 0 } },
  } });
  assert.deepEqual(result.endpoints.list, { avg_ms: 12, p95_ms: 20, requests: 40, requests_per_second: 4, error_rate: 0 });
  assert.equal(result.endpoints.geography.avg_ms, null);
  assert.equal(result.endpoints.geography.error_rate, null);
  assert.deepEqual(authorizationHeaders('ephemeral.test.token'), { Authorization: 'Bearer ephemeral.test.token' });
  assert.ok(!JSON.stringify(result).includes('ephemeral.test.token'));
});

test('k6 validates detail and geography using their separate response shapes', () => {
  const source = readFileSync(path.join(__dirname, 'read.k6.js'), 'utf8');
  assert.match(source, /if \(endpoint === 'list' \|\| endpoint === 'search'\)[\s\S]*?Array\.isArray\(body\.data\).*?body\.pagination\.total > 0;/);
  assert.match(source, /else if \(endpoint === 'detail'\) \{\s*valid = body\.data\?\.id === id;\s*\}/);
  assert.match(source, /else if \(endpoint === 'geography'\) \{\s*valid = body\.id === id && body\.administrative_area && Array\.isArray\(body\.names\) && Array\.isArray\(body\.neighbors\);\s*\}/);
  assert.doesNotMatch(source, /body\.id === id && \(endpoint !== 'geography'/);
});

test('k6 script has valid ES module syntax without requiring a k6 installation', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(path.join(__dirname, 'read.k6.js')), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('authenticated write config validates Bearer requests, response IDs, payload uniqueness and limits', async () => {
  const { authorizationHeaders, shouldUpdateAfterCreate, uniquePayloads, writeSettings } = await import('./write-config.mjs');
  const settings = writeSettings({
    PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', PERF_WRITE_TOKEN: 'ephemeral.test.token',
    PERF_RUN_ID: '0123456789abcdef', PERF_GOVERNORATE_ID: '17',
  });
  assert.equal(settings.vus, 2);
  assert.equal(settings.seconds, 30);
  assert.equal(settings.governorateId, 17);
  assert.deepEqual(authorizationHeaders(settings.token), { Authorization: 'Bearer ephemeral.test.token', 'content-type': 'application/json' });
  assert.equal(createdIdIsValid({ data: { id: 42 } }), true);
  for (const body of [null, {}, { id: 42 }, { data: {} }, { data: { id: 0 } }, { data: { id: 1.5 } }]) assert.equal(createdIdIsValid(body), false);
  assert.equal(updatedVillageIsValid({ id: 42 }, 42), true);
  assert.equal(updatedVillageIsValid({ data: { id: 42 } }, 42), false);
  assert.equal(updatedVillageIsValid({}, 42), false);
  assert.equal(shouldUpdateAfterCreate(true), true);
  assert.equal(shouldUpdateAfterCreate(false), false);
  const first = uniquePayloads('0123456789abcdef', 1, 0, 17);
  const second = uniquePayloads('0123456789abcdef', 1, 1, 17);
  assert.equal(first.create.governorate_id, 17);
  assert.ok(!Object.hasOwn(first.create, 'administrative_area_id'));
  assert.notEqual(first.create.name_en, second.create.name_en);
  assert.notEqual(first.update.name_en, second.update.name_en);
  assert.deepEqual(Object.keys(first.update), ['name_en']);
  for (const invalid of [
    { PERF_ISOLATED: 'false' }, { BASE_URL: 'https://example.com/api/v1' },
    { PERF_WRITE_TOKEN: undefined }, { PERF_RUN_ID: 'bad' }, { PERF_GOVERNORATE_ID: '0' },
    { PERF_VUS: '6' }, { PERF_SECONDS: '61' },
  ]) assert.throws(() => writeSettings({
    PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', PERF_WRITE_TOKEN: 'token',
    PERF_RUN_ID: '0123456789abcdef', PERF_GOVERNORATE_ID: '17', ...invalid,
  }));
});

test('write runner authenticates POST and PATCH, chains the created ID, and records only safe diagnostics', () => {
  const runner = readFileSync(path.join(__dirname, 'run-write.cjs'), 'utf8');
  const k6 = readFileSync(path.join(__dirname, 'write.k6.js'), 'utf8');
  const config = readFileSync(path.join(__dirname, 'write-config.mjs'), 'utf8');
  assert.match(runner, /loginForRead\(baseUrl, testAdmin\.email, testAdmin\.password\)/);
  assert.match(runner, /method: 'POST', headers, body: JSON\.stringify\(createPayload\)/);
  assert.match(runner, /method: 'PATCH', headers,[\s\S]*?JSON\.stringify\(\{ name_en:/);
  assert.match(k6, /http\.post\([\s\S]*?headers: authorizationHeaders\(settings\.token\)/);
  assert.match(k6, /http\.patch\([\s\S]*?villages\/\$\{villageId\}[\s\S]*?headers: authorizationHeaders\(settings\.token\)/);
  assert.match(k6, /validCreatedId\(createBody\)/);
  assert.match(k6, /validUpdatedVillage\(updateBody, villageId\)/);
  assert.match(k6, /if \(!shouldUpdateAfterCreate\(created\)\)[\s\S]*?return;[\s\S]*?http\.patch/);
  assert.match(config, /governorate_id: governorateId/);
  assert.doesNotMatch(config, /administrative_area_id/);
  assert.match(runner, /const failureOperations = new Set\(\['create', 'update'\]\)/);
  for (const operation of ['create', 'update']) {
    const metadata = {};
    recordFailureOperation(metadata, operation);
    assert.deepEqual(metadata, { failureOperation: operation });
  }
  for (const operation of ['', 'postgresql://private', 'synthetic.jwt.token', 'POST /villages']) {
    const metadata = {};
    recordFailureOperation(metadata, operation);
    assert.deepEqual(metadata, {});
  }
  const metadata = {};
  recordWriteFailureStage(metadata, 'k6 execution');
  recordWriteFailureStage(metadata, 'private connection string');
  assert.deepEqual(metadata, { failureStage: 'k6 execution' });
  const password = 'synthetic-password-secret';
  const token = 'synthetic.jwt.secret';
  assert.doesNotMatch(runner, /console\.(?:log|error)\([^\n]*(?:writeToken|\.password)/);
  assert.doesNotMatch(k6 + config, /console\.(?:log|error)\([^\n]*(?:token|password)/i);
  assert.ok(!JSON.stringify(metadata).includes(password));
  assert.ok(!JSON.stringify(metadata).includes(token));
});

test('write runner rejects project databases and only drops its exact owned disposable database', async () => {
  assert.throws(() => localAdminUrl('postgresql://127.0.0.1/qaryati_db'));
  assert.throws(() => localAdminUrl('postgresql://external.example/postgres'));
  const name = 'qaryati_perf_0123456789abcdef';
  const url = `postgresql://127.0.0.1/${name}`;
  const queries = [];
  const admin = { async query(sql) { queries.push(sql); } };
  assert.equal(await dropOwnedDatabase(admin, url, name, false), false);
  assert.equal(await dropOwnedDatabase(admin, url, name, true), true);
  assert.deepEqual(queries, [`DROP DATABASE "${name}" WITH (FORCE)`]);
  await assert.rejects(dropOwnedDatabase(admin, 'postgresql://127.0.0.1/qaryati_db', name, true));
  assert.equal(queries.length, 1);
});

test('write k6 script has valid ES module syntax without requiring k6', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(path.join(__dirname, 'write.k6.js')), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

class MockChildProcess extends (require('node:events').EventEmitter) {
  constructor(onSignal = () => {}, onSend = () => {}) {
    super();
    this.exitCode = null;
    this.signalCode = null;
    this.signals = [];
    this.onSignal = onSignal;
    this.onSend = onSend;
    this.sentMessages = [];
    this.connected = true;
  }

  send(message, callback) {
    this.sentMessages.push(message);
    const error = this.onSend(message, this);
    callback?.(error || null);
  }

  kill(signal) {
    this.signals.push(signal);
    this.onSignal(signal, this);
    return true;
  }

  finish(signal = null, closeDelayMs = 0) {
    if (signal) this.signalCode = signal;
    else this.exitCode = 0;
    this.emit('exit', this.exitCode, this.signalCode);
    setTimeout(() => {
      this.emit('close', this.exitCode, this.signalCode);
    }, closeDelayMs);
  }
}

const quickApiTimeouts = { ipcSendTimeoutMs: 10, shutdownTimeoutMs: 10, termTimeoutMs: 10, killTimeoutMs: 10, closeTimeoutMs: 30 };

test('API sends IPC shutdown first and receives validated stage summary before close', async () => {
  const summary = { stages: { transaction: { count: 1, average: 2, p50: 2, p95: 2, max: 2 } } };
  const api = new MockChildProcess(() => {}, (message, child) => {
    assert.equal(message, 'shutdown');
    child.emit('message', { type: 'village-create-stage-timings', summary });
    child.emit('message', { type: 'api-shutdown-complete' });
    setTimeout(() => child.finish(), 2);
  });
  const lifecycle = createApiLifecycle(api, { validateStageTimingSummary });
  const result = await stopApiProcess(api, { ...quickApiTimeouts, lifecycle, validateStageTimingSummary });
  assert.deepEqual(api.sentMessages, ['shutdown']);
  assert.deepEqual(api.signals, []);
  assert.equal(result.exited, true);
  assert.equal(result.closed, true);
  assert.equal(result.gracefulShutdown, true);
  assert.equal(result.shutdownAckReceived, true);
  assert.equal(result.stageTimingSummaryReceived, true);
  assert.deepEqual(result.stageTimingSummary, summary);
  assert.equal(api.listenerCount('message'), 0);
  assert.equal(api.listenerCount('close'), 0);
  assert.equal(api.listenerCount('exit'), 0);
});

test('Read API shutdown does not wait for a stage summary', async () => {
  const api = new MockChildProcess(() => {}, (_message, child) => setTimeout(() => child.finish(), 1));
  const result = await stopApiProcess(api, quickApiTimeouts);
  assert.equal(result.closed, true);
  assert.equal(result.stageTimingSummaryReceived, false);
  assert.equal(result.stageTimingSummary, undefined);
  const readRunner = readFileSync(path.join(__dirname, 'run-read.cjs'), 'utf8');
  assert.doesNotMatch(readRunner, /apiOptions:\s*\{\s*validateStageTimingSummary/);
});

test('API shutdown falls back to SIGTERM, then SIGKILL only after the prior timeout', async () => {
  const termApi = new MockChildProcess(signal => { if (signal === 'SIGTERM') setTimeout(() => termApi.finish(), 1); });
  const termResult = await stopApiProcess(termApi, { ...quickApiTimeouts, shutdownTimeoutMs: 2 });
  assert.deepEqual(termApi.sentMessages, ['shutdown']);
  assert.deepEqual(termApi.signals, ['SIGTERM']);
  assert.equal(termResult.closed, true);
  assert.equal(termResult.gracefulShutdown, false);

  const killApi = new MockChildProcess(signal => { if (signal === 'SIGKILL') setTimeout(() => killApi.finish('SIGKILL'), 1); });
  const killResult = await stopApiProcess(killApi, { ...quickApiTimeouts, shutdownTimeoutMs: 2, termTimeoutMs: 2 });
  assert.deepEqual(killApi.sentMessages, ['shutdown']);
  assert.deepEqual(killApi.signals, ['SIGTERM', 'SIGKILL']);
  assert.equal(killResult.closed, true);
  assert.equal(killResult.exitSignal, 'SIGKILL');
});

test('API monitor created immediately after fork preserves exit and close events that precede cleanup', async () => {
  const api = new MockChildProcess();
  assert.equal(Object.hasOwn(api, 'closed'), false);
  const lifecycle = createApiLifecycle(api);
  api.finish();
  await new Promise(resolve => setTimeout(resolve, 1));
  const result = await stopApiProcess(api, { ...quickApiTimeouts, lifecycle });
  assert.equal(lifecycle.state.exited, true);
  assert.equal(lifecycle.state.closed, true);
  assert.equal(await lifecycle.waitForClose(), true);
  assert.equal(result.closed, true);
  assert.deepEqual(api.sentMessages, []);
  assert.deepEqual(api.signals, []);
  assert.equal(api.listenerCount('message'), 0);
  assert.equal(api.listenerCount('exit'), 0);
  assert.equal(api.listenerCount('close'), 0);
});

test('close without exit remains distinguishable and cannot authorize database deletion', async () => {
  const api = new MockChildProcess();
  const lifecycle = createApiLifecycle(api);
  api.emit('close', null, null);
  const result = await stopApiProcess(api, { ...quickApiTimeouts, lifecycle });
  assert.equal(result.closed, true);
  assert.equal(result.exited, false);
  let dropped = false;
  const cleanup = await stopBothAndDrop({
    api, apiLifecycle: lifecycle,
    async dropDatabase() { dropped = true; return true; }, warn() {},
  });
  assert.equal(cleanup.apiClosed, true);
  assert.equal(cleanup.apiExited, false);
  assert.equal(dropped, false);
  assert.deepEqual(api.signals, []);
});

test('failed IPC send escalates through SIGTERM and SIGKILL with exit confirmation', async () => {
  const api = new MockChildProcess(signal => {
    if (signal === 'SIGKILL') setTimeout(() => api.finish('SIGKILL'), 1);
  }, () => new Error('synthetic IPC send failure'));
  const lifecycle = createApiLifecycle(api);
  const result = await stopApiProcess(api, { ...quickApiTimeouts, lifecycle, shutdownTimeoutMs: 1, termTimeoutMs: 1 });
  assert.deepEqual(api.sentMessages, ['shutdown']);
  assert.deepEqual(api.signals, ['SIGTERM', 'SIGKILL']);
  assert.equal(result.exited, true);
  assert.equal(result.closed, true);
  assert.equal(result.shutdownAckReceived, false);
  assert.equal(result.gracefulShutdown, false);
});

test('API cleanup waits for close after exit and drains logs before database drop', async () => {
  const api = new MockChildProcess(() => {}, (_message, child) => {
    child.emit('message', { type: 'api-shutdown-complete' });
    child.finish(null, 15);
  });
  const lifecycle = createApiLifecycle(api);
  const { Writable } = require('node:stream');
  const log = new Writable({ write(_chunk, _encoding, callback) { setTimeout(callback, 2); } });
  let dropped = false;
  const result = await stopBothAndDrop({
    api, apiLifecycle: lifecycle, apiOptions: { ...quickApiTimeouts, shutdownTimeoutMs: 50 },
    async beforeDrop() {
      assert.equal(lifecycle.state.closed, true, 'source stdout/stderr close must precede log finalization');
      await finishLogStream(log);
      assert.equal(log.writableFinished, true);
    },
    async dropDatabase() { assert.equal(log.writableFinished, true); dropped = true; return true; },
  });
  assert.equal(result.apiExited, true);
  assert.equal(result.apiClosed, true);
  assert.equal(dropped, true);
});

test('Write summary is validated and saved without accepting extra or sensitive fields', () => {
  const folder = mkdtempSync(path.join(require('node:os').tmpdir(), 'qaryati-stage-summary-'));
  const summary = { stages: { serviceCreate: { count: 2, average: 3, p50: 2, p95: 4, max: 4 } } };
  try {
    assert.equal(saveStageTimingSummary(folder, summary), true);
    assert.deepEqual(JSON.parse(readFileSync(path.join(folder, 'stage-timings.json'), 'utf8')), summary);
    assert.equal(saveStageTimingSummary(folder, { stages: { password: summary.stages.serviceCreate } }), false);
    assert.equal(saveStageTimingSummary(folder, { stages: { transaction: { ...summary.stages.serviceCreate, token: 'secret' } } }), false);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test('Write summary save completes before database deletion and is awaited', async () => {
  const folder = mkdtempSync(path.join(require('node:os').tmpdir(), 'qaryati-stage-before-drop-'));
  const summary = { stages: { serviceCreate: { count: 1, average: 3, p50: 3, p95: 3, max: 3 } } };
  const api = new MockChildProcess(() => {}, (_message, child) => {
    child.emit('message', { type: 'village-create-stage-timings', summary });
    child.emit('message', { type: 'api-shutdown-complete' });
    child.finish();
  });
  const lifecycle = createApiLifecycle(api, {
    validateStageTimingSummary,
    async onStageTimingSummary(value) {
      await new Promise(resolve => setTimeout(resolve, 15));
      assert.equal(saveStageTimingSummary(folder, value), true);
    },
  });
  try {
    let dropped = false;
    const result = await stopBothAndDrop({
      api, apiLifecycle: lifecycle,
      apiOptions: { ...quickApiTimeouts, shutdownTimeoutMs: 30 },
      beforeDrop: async () => {
        assert.equal(lifecycle.state.stageTimingSummaryReceived, true);
        assert.equal(lifecycle.state.stageTimingSummarySaved, true);
        assert.deepEqual(JSON.parse(readFileSync(path.join(folder, 'stage-timings.json'), 'utf8')), summary);
      },
      async dropDatabase() { dropped = true; return true; },
    });
    assert.equal(result.stageTimingSummarySaved, true);
    assert.equal(dropped, true);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test('failed Write summary save prevents database deletion', async () => {
  const summary = { stages: { serviceCreate: { count: 1, average: 3, p50: 3, p95: 3, max: 3 } } };
  const api = new MockChildProcess(() => {}, (_message, child) => {
    child.emit('message', { type: 'village-create-stage-timings', summary });
    child.emit('message', { type: 'api-shutdown-complete' });
    child.finish();
  });
  const lifecycle = createApiLifecycle(api, {
    validateStageTimingSummary,
    async onStageTimingSummary() { await Promise.resolve(); throw new Error('synthetic filesystem failure'); },
  });
  let dropped = false;
  await assert.rejects(stopBothAndDrop({
    api, apiLifecycle: lifecycle,
    apiOptions: { ...quickApiTimeouts, shutdownTimeoutMs: 30 },
    async dropDatabase() { dropped = true; return true; }, warn() {},
  }), error => error.code === 'STAGE_TIMING_SAVE_FAILED');
  assert.equal(lifecycle.state.stageTimingSummaryReceived, true);
  assert.equal(lifecycle.state.stageTimingSummarySaved, false);
  assert.equal(lifecycle.state.stageTimingSaveError, true);
  assert.equal(dropped, false);
});

test('repeated API cleanup reuses one promise and installs no duplicate listeners', async () => {
  const api = new MockChildProcess(() => {}, (_message, child) => {
    child.emit('message', { type: 'api-shutdown-complete' });
    setTimeout(() => child.finish(), 1);
  });
  const lifecycle = createApiLifecycle(api);
  const first = stopApiProcess(api, { ...quickApiTimeouts, lifecycle });
  const second = stopApiProcess(api, { ...quickApiTimeouts, lifecycle });
  assert.equal(first, second);
  const [one, two] = await Promise.all([first, second]);
  assert.equal(one.closed, true);
  assert.equal(two.closed, true);
  assert.deepEqual(api.sentMessages, ['shutdown']);
  assert.equal(api.listenerCount('message'), 0);
  assert.equal(api.listenerCount('exit'), 0);
  assert.equal(api.listenerCount('close'), 0);
});

test('API that exited before cleanup receives no IPC or signals and its listeners do not leak', async () => {
  const api = new MockChildProcess();
  const lifecycle = createApiLifecycle(api);
  api.finish();
  await new Promise(resolve => setTimeout(resolve, 1));
  const result = await stopApiProcess(api, { ...quickApiTimeouts, lifecycle });
  assert.equal(result.exited, true);
  assert.equal(result.closed, true);
  assert.deepEqual(api.sentMessages, []);
  assert.deepEqual(api.signals, []);
  assert.equal(api.listenerCount('message'), 0);
  assert.equal(api.listenerCount('close'), 0);
  assert.equal(api.listenerCount('exit'), 0);
});

test('cleanup waits for SIGTERM exit and recognizes processes that already exited', async () => {
  const child = new MockChildProcess(signal => {
    if (signal === 'SIGTERM') setTimeout(() => child.finish(), 5);
  });
  assert.equal(await stopChildProcess(child, { termTimeoutMs: 50, killTimeoutMs: 20 }), true);
  assert.deepEqual(child.signals, ['SIGTERM']);
  assert.equal(child.exitCode, 0);

  const exited = new MockChildProcess();
  const exitedLifecycle = createProcessLifecycle(exited);
  exited.finish();
  await new Promise(resolve => setTimeout(resolve, 1));
  assert.equal(await stopChildProcess(exited, { lifecycle: exitedLifecycle }), true);
  assert.deepEqual(exited.signals, []);
});

test('k6 exit with delayed close cannot drop the database while API closes first', async () => {
  const k6 = new MockChildProcess(signal => {
    if (signal === 'SIGTERM') {
      k6.exitCode = 0;
      k6.emit('exit', 0, null);
      setTimeout(() => k6.emit('close', 0, null), 35);
    }
  });
  const k6Lifecycle = createProcessLifecycle(k6);
  const api = new MockChildProcess(() => {}, (_message, child) => {
    child.emit('message', { type: 'api-shutdown-complete' });
    child.finish();
  });
  const apiLifecycle = createApiLifecycle(api);
  let dropped = false;
  const cleanupPromise = stopBothAndDrop({
    k6, k6Lifecycle, api, apiLifecycle,
    options: { termTimeoutMs: 100, closeTimeoutMs: 100 },
    apiOptions: { ...quickApiTimeouts, shutdownTimeoutMs: 30 },
    async dropDatabase() { assert.equal(k6Lifecycle.state.closed, true); dropped = true; return true; },
  });
  await new Promise(resolve => setTimeout(resolve, 15));
  assert.equal(apiLifecycle.state.closed, true);
  assert.equal(k6Lifecycle.state.exited, true);
  assert.equal(k6Lifecycle.state.closed, false);
  assert.equal(dropped, false);
  const result = await cleanupPromise;
  assert.equal(result.databaseDropped, true);
  assert.equal(dropped, true);
});

test('k6 exit and close captured before cleanup are restored without resending signals', async () => {
  const k6 = new MockChildProcess();
  const lifecycle = createProcessLifecycle(k6);
  k6.finish();
  await new Promise(resolve => setTimeout(resolve, 1));
  assert.equal(await stopChildProcess(k6, { lifecycle, termTimeoutMs: 5 }), true);
  assert.equal(lifecycle.state.exited, true);
  assert.equal(lifecycle.state.closed, true);
  assert.deepEqual(k6.signals, []);
  assert.equal(k6.listenerCount('exit'), 0);
  assert.equal(k6.listenerCount('close'), 0);
});

test('k6 exit without close retains the database after bounded waiting', async () => {
  const k6 = new MockChildProcess(signal => {
    if (signal === 'SIGTERM') { k6.exitCode = 0; k6.emit('exit', 0, null); }
  });
  const k6Lifecycle = createProcessLifecycle(k6);
  const api = new MockChildProcess(signal => { if (signal === 'SIGTERM') api.finish(); });
  const apiLifecycle = createApiLifecycle(api);
  let dropped = false;
  const result = await stopBothAndDrop({
    k6, k6Lifecycle, api, apiLifecycle,
    options: { termTimeoutMs: 2, closeTimeoutMs: 3, killTimeoutMs: 2 },
    apiOptions: quickApiTimeouts,
    async dropDatabase() { dropped = true; return true; }, warn() {},
  });
  assert.equal(result.k6Exited, true);
  assert.equal(result.k6Closed, false);
  assert.equal(result.databaseDropped, false);
  assert.equal(dropped, false);
  assert.deepEqual(k6.signals, ['SIGTERM']);
});

test('k6 close without exit is not a confirmed shutdown and cannot drop the database', async () => {
  const k6 = new MockChildProcess(signal => {
    if (signal === 'SIGTERM') k6.emit('close', null, null);
  });
  const k6Lifecycle = createProcessLifecycle(k6);
  const result = await stopChildProcess(k6, { lifecycle: k6Lifecycle, termTimeoutMs: 2, killTimeoutMs: 2 });
  assert.equal(result, false);
  assert.equal(k6Lifecycle.state.closed, true);
  assert.equal(k6Lifecycle.state.exited, false);
  let dropped = false;
  const api = new MockChildProcess();
  const apiLifecycle = createApiLifecycle(api);
  api.finish();
  await new Promise(resolve => setTimeout(resolve, 1));
  const cleanup = await stopBothAndDrop({
    k6, k6Lifecycle, api, apiLifecycle,
    async dropDatabase() { dropped = true; return true; }, warn() {},
  });
  assert.equal(cleanup.databaseDropped, false);
  assert.equal(dropped, false);
});

test('k6 SIGKILL escalation waits for both exit and close; kill() return alone is insufficient', async () => {
  const k6 = new MockChildProcess(signal => {
    if (signal === 'SIGKILL') k6.finish('SIGKILL', 8);
  });
  const lifecycle = createProcessLifecycle(k6);
  const started = Date.now();
  assert.equal(await stopChildProcess(k6, { lifecycle, termTimeoutMs: 2, killTimeoutMs: 50 }), true);
  assert.deepEqual(k6.signals, ['SIGTERM', 'SIGKILL']);
  assert.equal(lifecycle.state.exited, true);
  assert.equal(lifecycle.state.closed, true);
  assert.ok(Date.now() - started >= 8);

  const lyingKill = new MockChildProcess(() => {}); // kill() returns true but emits neither lifecycle event.
  const lyingLifecycle = createProcessLifecycle(lyingKill);
  assert.equal(await stopChildProcess(lyingKill, { lifecycle: lyingLifecycle, termTimeoutMs: 2, killTimeoutMs: 2 }), false);
  assert.deepEqual(lyingKill.signals, ['SIGTERM', 'SIGKILL']);
  assert.equal(lyingLifecycle.state.exited, false);
  assert.equal(lyingLifecycle.state.closed, false);
});

test('repeated k6 cleanup shares one bounded stop and does not duplicate lifecycle listeners', async () => {
  const k6 = new MockChildProcess(signal => { if (signal === 'SIGTERM') setTimeout(() => k6.finish(), 2); });
  const lifecycle = createProcessLifecycle(k6);
  const first = stopChildProcess(k6, { lifecycle, termTimeoutMs: 30 });
  const second = stopChildProcess(k6, { lifecycle, termTimeoutMs: 30 });
  assert.equal(k6.listenerCount('exit'), 1);
  assert.equal(k6.listenerCount('close'), 1);
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.deepEqual(k6.signals, ['SIGTERM']);
  assert.equal(k6.listenerCount('exit'), 0);
  assert.equal(k6.listenerCount('close'), 0);
});

test('Read and Write runners monitor k6 immediately and share stopBothAndDrop cleanup', () => {
  for (const filename of ['run-read.cjs', 'run-write.cjs']) {
    const source = readFileSync(path.join(__dirname, filename), 'utf8');
    const spawnAt = source.indexOf("k6 = spawn('k6'");
    const monitorAt = source.indexOf('k6Lifecycle = createProcessLifecycle(k6)', spawnAt);
    assert.ok(spawnAt >= 0 && monitorAt > spawnAt && monitorAt - spawnAt < 500, `${filename} attaches lifecycle monitoring immediately after k6 spawn`);
    const cleanupAt = source.indexOf('stopBothAndDrop({', monitorAt);
    assert.ok(cleanupAt > monitorAt && source.slice(cleanupAt, cleanupAt + 1000).includes('k6Lifecycle'), `${filename} passes k6 lifecycle to shared cleanup`);
  }
  assert.equal(typeof createProcessLifecycle, 'function');
});

test('cleanup escalates to SIGKILL and waits for its exit confirmation', async () => {
  const child = new MockChildProcess(signal => {
    if (signal === 'SIGKILL') setTimeout(() => child.finish('SIGKILL'), 10);
  });
  const start = Date.now();
  assert.equal(await stopChildProcess(child, { termTimeoutMs: 5, killTimeoutMs: 50 }), true);
  assert.deepEqual(child.signals, ['SIGTERM', 'SIGKILL']);
  assert.equal(child.signalCode, 'SIGKILL');
  assert.ok(Date.now() - start >= 10, 'stop resolves only after the mock exit event');
});

test('database deletion waits for both processes and is skipped if either exit is unconfirmed', async () => {
  const k6 = new MockChildProcess(signal => { if (signal === 'SIGTERM') setTimeout(() => k6.finish(), 10); });
  const api = new MockChildProcess(signal => { if (signal === 'SIGTERM') setTimeout(() => api.finish(), 20); });
  let drops = 0;
  const clean = await stopBothAndDrop({
    k6, api, options: { termTimeoutMs: 50, killTimeoutMs: 20 }, apiOptions: { ...quickApiTimeouts, shutdownTimeoutMs: 2 },
    async dropDatabase() { assert.equal(k6.exitCode, 0); assert.equal(api.exitCode, 0); drops++; return true; },
  });
  assert.equal(clean.k6Exited, true);
  assert.equal(clean.apiExited, true);
  assert.equal(clean.apiClosed, true);
  assert.equal(clean.databaseDropped, true);
  assert.equal(drops, 1);

  const stuck = new MockChildProcess();
  const stoppedApi = new MockChildProcess(signal => { if (signal === 'SIGTERM') stoppedApi.finish(); });
  let unsafeDrop = false;
  const retained = await stopBothAndDrop({
    k6: stuck, api: stoppedApi, options: { termTimeoutMs: 2, killTimeoutMs: 2 }, apiOptions: quickApiTimeouts, warn() {},
    async dropDatabase() { unsafeDrop = true; return true; },
  });
  assert.equal(retained.k6Exited, false);
  assert.equal(retained.apiExited, true);
  assert.equal(retained.databaseDropped, false);
  assert.equal(unsafeDrop, false);
  assert.deepEqual(stuck.signals, ['SIGTERM', 'SIGKILL']);
});

test('cleanup attempts to stop both children even when one child rejects a signal', async () => {
  const failed = new MockChildProcess(() => { throw new Error('synthetic mock failure'); });
  const responsive = new MockChildProcess(signal => { if (signal === 'SIGTERM') responsive.finish(); });
  const result = await stopBothAndDrop({
    k6: failed, api: responsive, options: { termTimeoutMs: 2, killTimeoutMs: 2 }, apiOptions: quickApiTimeouts, warn() {},
    async dropDatabase() { assert.fail('must retain database when one process cannot be confirmed'); },
  });
  assert.equal(result.k6Exited, false);
  assert.equal(result.apiExited, true);
  assert.equal(result.databaseDropped, false);
  assert.deepEqual(failed.signals, ['SIGTERM', 'SIGKILL']);
  assert.deepEqual(responsive.signals, ['SIGTERM']);
});

test('write metric summary matches k6 tagged metric values and excludes skipped PATCH requests', async () => {
  const { summarize } = await import('./write-config.mjs');
  const k6Summary = { metrics: {
    'write_duration_ms{operation:create}': { type: 'trend', contains: 'time', values: { avg: 12.5, 'p(95)': 20 } },
    'write_requests{operation:create}': { type: 'counter', contains: 'default', values: { count: 4, rate: 2 } },
    'write_errors{operation:create}': { type: 'rate', contains: 'default', values: { rate: 0.25, passes: 3, fails: 1 } },
    'http_req_failed{operation:create}': { type: 'rate', contains: 'default', values: { rate: 0.25, passes: 3, fails: 1 } },
    'write_duration_ms{operation:update}': { type: 'trend', contains: 'time', values: { avg: 30, 'p(95)': 45 } },
    'write_requests{operation:update}': { type: 'counter', contains: 'default', values: { count: 3, rate: 1.5 } },
    'write_errors{operation:update}': { type: 'rate', contains: 'default', values: { rate: 0.3333333333, passes: 2, fails: 1 } },
    'http_req_failed{operation:update}': { type: 'rate', contains: 'default', values: { rate: 0.3333333333, passes: 2, fails: 1 } },
    write_cycles: { type: 'counter', contains: 'default', values: { count: 4, rate: 2 } },
    write_completed_cycles: { type: 'counter', contains: 'default', values: { count: 2, rate: 1 } },
    write_cycle_errors: { type: 'rate', contains: 'default', values: { rate: 0.5, passes: 2, fails: 2 } },
  } };
  const result = summarize(k6Summary);
  assert.deepEqual(result.operations.create, {
    avg_ms: 12.5, p95_ms: 20, requests: 4, requests_per_second: 2,
    semantic_error_rate: 0.25, http_failure_rate: 0.25,
  });
  assert.deepEqual(result.operations.update, {
    avg_ms: 30, p95_ms: 45, requests: 3, requests_per_second: 1.5,
    semantic_error_rate: 0.3333333333, http_failure_rate: 0.3333333333,
  });
  assert.deepEqual(result.cycles, { attempted: 4, completed: 2, failed: 2, error_rate: 0.5 });
  assert.deepEqual(result.units, { duration: 'milliseconds', throughput: 'requests/second', rates: 'fraction' });
  assert.equal(result.operations.update.requests, 3, 'failed creates do not manufacture a fourth PATCH sample');
  assert.equal(result.operations.update.requests_per_second, 1.5);
  assert.equal(result.operations.update.semantic_error_rate, 0.3333333333, 'only the three executed PATCH requests form its denominator');
});

test('CI parses with minimal permissions and uses the isolated service plus repository scripts', () => {
  const document = YAML.parseDocument(readFileSync(path.resolve(__dirname, '../../.github/workflows/villages-geography-ci.yml'), 'utf8'), { uniqueKeys: true });
  assert.deepEqual(document.errors, []);
  const workflow = document.toJS();
  assert.ok(Object.hasOwn(workflow.on, 'pull_request'));
  assert.deepEqual(workflow.on.push.branches, ['feature/**']);
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  assert.equal(workflow.jobs.quality.services.postgres.image, 'postgres:17');
  const steps = workflow.jobs.quality.steps;
  assert.ok(!workflow.jobs.quality.env, 'Resolve service ports at step scope, not job env.');
  const integration = steps.find(step => step.run === 'npm run test:integration');
  assert.ok(integration.env.TEST_ADMIN_DATABASE_URL.includes('job.services.postgres.ports[5432]'));
  assert.equal(steps.find(step => step.uses?.startsWith('actions/setup-node')).with['node-version'], '24');
  for (const command of ['npm ci', 'npm run typecheck', 'npm run build', 'npm run test:typecheck', 'npm test', 'npm run docs:validate', 'npm run perf:validate', 'npm run test:integration', 'git diff --check']) assert.ok(steps.some(step => step.run === command), command);
  assert.ok(steps.some(step => step.run?.includes('prisma generate --config prisma7.config.ts')));
  assert.ok(!JSON.stringify(workflow).includes('secrets.'));
});
