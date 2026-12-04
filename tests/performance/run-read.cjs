const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync, fork } = require('node:child_process');
const { mkdirSync, writeFileSync, createWriteStream, existsSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { assertOwnedDatabase, seedFixture } = require('./fixture.cjs');

const root = path.resolve(__dirname, '../..');
const EXPECTED_TEST_POSTGRES_PORT = 55437;
const { createApiLifecycle, createProcessLifecycle, stopBothAndDrop } = require('./process-cleanup.cjs');
const save = (folder, name, value) => writeFileSync(path.join(folder, name), JSON.stringify(value, null, 2) + '\n');
const failureStages = new Set([
  'database setup', 'fixture setup', 'admin setup', 'API startup',
  'login', 'preflight reads', 'k6 execution', 'cleanup',
]);
const failureReads = new Set(['list', 'search', 'detail', 'geography']);

function recordFailureStage(metadata, stage) {
  if (failureStages.has(stage)) metadata.failureStage = stage;
}

function recordFailureRead(metadata, read) {
  if (failureReads.has(read)) metadata.failureRead = read;
}

function preflightResponseMatches(read, status, body, expectedId) {
  if (status !== 200) return false;
  if (read === 'list' || read === 'search') return Boolean(body?.data?.length);
  if (read === 'detail') return body?.data?.id === expectedId;
  if (read === 'geography') return body?.id === expectedId;
  return false;
}

function localAdminUrl(value) {
  if (!value) throw new Error('Set PERF_ADMIN_DATABASE_URL explicitly; local .env/DATABASE_URL is never used.');
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !['127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Benchmark PostgreSQL must use loopback in the dedicated test environment.');
  }
  if (Number(url.port) !== EXPECTED_TEST_POSTGRES_PORT) throw new Error('Benchmark PostgreSQL must use the dedicated test port.');
  if (decodeURIComponent(url.pathname) !== '/postgres' || url.search || url.hash) {
    throw new Error('Benchmark administration must use the dedicated local postgres database without connection overrides.');
  }
  return url;
}

function k6Environment(env, readToken) {
  // Only this run's short-lived token is added; inherited credentials and remote output settings stay excluded.
  const allowed = ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'];
  const result = Object.fromEntries(allowed.filter(key => env[key] !== undefined).map(key => [key, env[key]]));
  if (readToken !== undefined) {
    if (typeof readToken !== 'string' || !readToken) throw new Error('An authenticated benchmark token is required.');
    result.PERF_READ_TOKEN = readToken;
  }
  return result;
}

function randomTestPassword() {
  return randomBytes(32).toString('base64url');
}

async function createSyntheticAdmin(databaseUrl, ownedName, dependencies = {}) {
  assertOwnedDatabase(databaseUrl, ownedName);
  const client = dependencies.createClient
    ? dependencies.createClient(databaseUrl)
    : new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  const hashPassword = dependencies.hashPassword || (password => {
    const servicePath = path.join(root, 'dist/modules/users-auth/services/password.service.js');
    return require(servicePath).hashPassword(password);
  });
  const password = (dependencies.randomPassword || randomTestPassword)();
  const email = `perf-admin-${randomBytes(16).toString('hex')}@example.test`;

  try {
    const passwordHash = await hashPassword(password);
    await client.connect();
    const insertedRole = await client.query(
      'INSERT INTO "Roles" ("name", "description") VALUES ($1, $2) ON CONFLICT ("name") DO NOTHING RETURNING "id"',
      ['admin', 'Disposable performance benchmark account'],
    );
    const roleId = insertedRole.rows[0]?.id ?? (await client.query('SELECT "id" FROM "Roles" WHERE "name" = $1', ['admin'])).rows[0]?.id;
    if (!Number.isSafeInteger(roleId) || roleId < 1) throw new Error('Synthetic Admin role setup failed.');
    await client.query(
      'INSERT INTO "Users" ("name", "email", "password_hash", "role_id", "updated_at") VALUES ($1, $2, $3, $4, NOW())',
      ['Disposable Performance Admin', email, passwordHash, roleId],
    );
    return { email, password };
  } catch {
    throw new Error('Synthetic Admin setup failed safely; sensitive details were omitted.');
  } finally {
    await client.end();
  }
}

function assertLoopbackApiUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Isolated API URL is invalid.'); }
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !/^\/api\/v1\/?$/.test(url.pathname) || url.username || url.password || url.search || url.hash) {
    throw new Error('Only the runner-created loopback API is allowed.');
  }
  return url;
}

async function loginForRead(baseUrl, email, password, fetchImpl = fetch) {
  assertLoopbackApiUrl(baseUrl);
  let response;
  try {
    response = await fetchImpl(`${baseUrl}/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }), redirect: 'error', signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new Error('Isolated API authentication failed safely.');
  }
  if (response.status !== 200) throw new Error('Isolated API authentication failed safely.');
  let body;
  try { body = await response.json(); } catch { throw new Error('Isolated API authentication response was invalid.'); }
  const token = body?.data?.accessToken;
  if (typeof token !== 'string' || !token) throw new Error('Isolated API authentication response was invalid.');
  return token;
}

function runnerErrorMessage(error) {
  const code = typeof error?.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : null;
  return code ? `Performance runner failed (${code}); sensitive details were omitted.` : 'Performance runner failed safely; sensitive details were omitted.';
}

async function dropOwnedDatabase(admin, databaseUrl, ownedName, created) {
  if (!created) return false;
  assertOwnedDatabase(databaseUrl, ownedName);
  await admin.query(`DROP DATABASE "${ownedName}" WITH (FORCE)`);
  return true;
}

function serverEnvironment(env, databaseUrl, jwtSecret, dotenvConfigPath, enableStageTiming = false) {
  const allowed = ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'];
  const result = {
    ...Object.fromEntries(allowed.filter(key => env[key] !== undefined).map(key => [key, env[key]])),
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    DOTENV_CONFIG_PATH: dotenvConfigPath,
    NODE_ENV: 'test',
    ENABLE_GEOGRAPHY_LOCAL_WRITES: 'false',
    ENABLE_VILLAGE_DELETE_TEST: 'false',
  };
  if (enableStageTiming) result.PERF_STAGE_TIMING = '1';
  return result;
}

function finishLogStream(log) {
  if (log.writableFinished || log.destroyed) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = () => { log.removeListener('error', fail); resolve(); };
    const fail = error => { log.removeListener('finish', finish); reject(error); };
    log.once('finish', finish);
    log.once('error', fail);
    log.end();
  });
}

async function main() {
  const smoke = process.argv.includes('--smoke');
  const adminUrl = localAdminUrl(process.env.PERF_ADMIN_DATABASE_URL);
  if (process.env.BASE_URL || process.env.VILLAGE_IDS) throw new Error('BASE_URL and VILLAGE_IDS are managed by the isolated runner; unset overrides.');
  const { readLoadSettings, authorizationHeaders } = await import('./read-config.mjs');
  const load = readLoadSettings({ PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', VILLAGE_IDS: '1', PERF_VUS: process.env.PERF_VUS, PERF_SECONDS: process.env.PERF_SECONDS });
  let k6Version = null;
  if (!smoke) {
    const probe = spawnSync('k6', ['version'], { encoding: 'utf8', timeout: 5000, env: k6Environment(process.env) });
    if (probe.error || probe.status !== 0) throw new Error('k6 is unavailable. No benchmark/database was started. Install k6 separately or run perf:smoke for harness validation only.');
    k6Version = probe.stdout.trim();
  }
  if (!existsSync(path.join(root, 'dist/server.js'))) throw new Error('Run npm run build before the benchmark.');
  const folder = path.join(__dirname, 'results', new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(3).toString('hex'));
  mkdirSync(folder, { recursive: true });
  const ownedName = `qaryati_perf_${randomBytes(8).toString('hex')}`;
  const testUrl = new URL(adminUrl); testUrl.pathname = `/${ownedName}`;
  assertOwnedDatabase(testUrl.toString(), ownedName);
  const admin = new Client({ connectionString: adminUrl.toString(), connectionTimeoutMillis: 5000, statement_timeout: 15000 });
  let created = false, server, apiLifecycle, k6, k6Lifecycle, interrupted = false, readToken, testAdmin;
  const interrupt = () => { interrupted = true; k6?.kill('SIGTERM'); };
  process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
  const log = createWriteStream(path.join(folder, 'server.log'));
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? 'unavailable';
  const metadata = { startedAt: new Date().toISOString(), mode: smoke ? 'harness-smoke-only' : 'k6-read-benchmark', benchmarkExecuted: false, gitCommit: git('rev-parse', 'HEAD'), workingTreeDirty: Boolean(git('status', '--porcelain')), node: process.version, platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, totalMemoryBytes: os.totalmem(), k6Version, profile: { vus: load.vus, seconds: load.seconds, pauseSeconds: 1 }, cleanupComplete: false, k6ExitCode: null, k6ExitSignal: null, k6Exited: false, k6Closed: false, apiExitCode: null, apiExitSignal: null, apiExited: false, apiClosed: false, apiGracefulShutdown: false, apiShutdownAckReceived: false, stageTimingSummaryReceived: false, stageTimingSummarySaved: false };
  let stage = 'database setup', runError, cleanupError;
  save(folder, 'environment.json', metadata);
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${ownedName}"`); created = true;
    stage = 'fixture setup';
    const fixture = await seedFixture(testUrl.toString(), ownedName);
    stage = 'admin setup';
    testAdmin = await createSyntheticAdmin(testUrl.toString(), ownedName);
    metadata.fixture = fixture.counts; metadata.postgresVersion = fixture.postgresVersion;
    save(folder, 'query-plans.json', { description: 'Planner estimates for representative SQL, not EXPLAIN ANALYZE timings or an exact Prisma SQL trace.', plans: fixture.plans, indexes: fixture.indexes });
    if (interrupted) throw new Error('Run interrupted before load.');
    stage = 'API startup';
    server = fork(path.join(__dirname, 'server.cjs'), [], {
      cwd: root, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: serverEnvironment(
        process.env,
        testUrl.toString(),
        randomBytes(32).toString('base64url'),
        path.join(os.tmpdir(), `qaryati-performance-no-env-${randomBytes(16).toString('hex')}`),
      ),
    });
    apiLifecycle = createApiLifecycle(server);
    server.stdout.pipe(log, { end: false }); server.stderr.pipe(log, { end: false });
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Isolated API startup timed out.')), 15000);
      server.once('message', message => { clearTimeout(timer); resolve(message.port); });
      server.once('error', error => { clearTimeout(timer); reject(error); });
      server.once('exit', () => { clearTimeout(timer); reject(new Error('Isolated API exited before startup.')); });
    });
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;
    assertLoopbackApiUrl(baseUrl);
    stage = 'login';
    readToken = await loginForRead(baseUrl, testAdmin.email, testAdmin.password);
    testAdmin.password = undefined;
    const paths = [
      { name: 'list', path: '/villages?limit=10' },
      { name: 'search', path: '/villages?search=Synthetic%20Village%2000&limit=10' },
      { name: 'detail', path: `/villages/${fixture.ids[0]}` },
      { name: 'geography', path: `/villages/${fixture.ids[0]}/geography` },
    ];
    stage = 'preflight reads';
    for (const { name, path: route } of paths) {
      recordFailureRead(metadata, name);
      const res = await fetch(baseUrl + route, { headers: authorizationHeaders(readToken), redirect: 'error', signal: AbortSignal.timeout(5000) });
      const body = await res.json();
      if (!preflightResponseMatches(name, res.status, body, fixture.ids[0])) throw new Error('Fixture preflight failed.');
      if (name === 'list' && body?.pagination?.total !== fixture.counts.villages) throw new Error('Unexpected list fixture count.');
      if (name === 'search' && body?.pagination?.total !== 99) throw new Error('Unexpected search fixture count.');
      if (name === 'geography' && (body?.names?.length !== 2 || body?.neighbors?.length !== 1 || !body?.administrative_area)) throw new Error('Unexpected geography fixture shape.');
      delete metadata.failureRead;
    }
    metadata.preflightReads = paths.length;
    save(folder, 'environment.json', metadata);
    if (interrupted) throw new Error('Run interrupted before load.');
    if (!smoke) {
      stage = 'k6 execution';
      const args = ['run', path.join(__dirname, 'read.k6.js')];
      if (process.env.PERF_RAW === 'true') args.splice(1, 0, '--out', 'json=timeseries.json');
      k6 = spawn('k6', args, { cwd: folder, stdio: 'inherit', env: {
        ...k6Environment(process.env, readToken), K6_NO_USAGE_REPORT: 'true', PERF_ISOLATED: 'true', BASE_URL: baseUrl,
        VILLAGE_IDS: fixture.ids.slice(0, 20).join(','), PERF_VUS: String(load.vus), PERF_SECONDS: String(load.seconds),
      } });
      k6Lifecycle = createProcessLifecycle(k6);
      metadata.benchmarkExecuted = true;
      const status = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { k6.kill('SIGTERM'); reject(new Error('k6 exceeded the bounded runtime.')); }, (load.seconds + 30) * 1000);
        k6.once('error', error => { clearTimeout(timer); reject(error); });
        k6.once('exit', code => { clearTimeout(timer); resolve(code); });
      });
      metadata.k6ExitCode = status;
      if (status !== 0) throw new Error('k6 failed or provisional thresholds were exceeded; retain artifacts for diagnosis.');
    }
    console.log(smoke ? 'Four isolated fixture reads passed. This is not a load benchmark.' : 'Read benchmark completed.');
  } catch (error) {
    recordFailureStage(metadata, stage);
    runError = error;
  } finally {
    try {
      stage = 'cleanup';
      if (testAdmin) testAdmin.password = undefined;
      const cleanup = await stopBothAndDrop({
        k6, k6Lifecycle, api: server, apiLifecycle,
        beforeDrop: () => finishLogStream(log),
        dropDatabase: () => dropOwnedDatabase(admin, testUrl.toString(), ownedName, created),
        warn: message => console.warn(message),
      });
      metadata.apiExitCode = cleanup.apiExitCode;
      metadata.apiExitSignal = cleanup.apiExitSignal;
      metadata.apiExited = cleanup.apiExited;
      metadata.apiClosed = cleanup.apiClosed;
      metadata.apiGracefulShutdown = cleanup.apiGracefulShutdown;
      metadata.apiShutdownAckReceived = cleanup.apiShutdownAckReceived;
      metadata.stageTimingSummaryReceived = cleanup.stageTimingSummaryReceived;
      metadata.stageTimingSummarySaved = cleanup.stageTimingSummarySaved;
      metadata.k6ExitCode = k6Lifecycle?.state.exitCode ?? null;
      metadata.k6ExitSignal = k6Lifecycle?.state.exitSignal ?? null;
      metadata.k6Exited = cleanup.k6Exited;
      metadata.k6Closed = cleanup.k6Closed;
      metadata.cleanupComplete = cleanup.k6Exited && cleanup.k6Closed && cleanup.apiExited && cleanup.apiClosed && (!created || cleanup.databaseDropped);
      if (!cleanup.k6Exited || !cleanup.k6Closed || !cleanup.apiExited || !cleanup.apiClosed) {
        metadata.databaseRetainedReason = cleanup.databaseRetainedReason || 'process_shutdown_unconfirmed';
        cleanupError = new Error('Cleanup could not confirm benchmark process and stream closure; database retained.');
      }
    } catch (error) {
      if (!metadata.failureStage) recordFailureStage(metadata, stage);
      cleanupError = error;
      if (error?.code === 'STAGE_TIMING_SAVE_FAILED') metadata.databaseRetainedReason = 'stage_timing_save_failed';
      else if (error?.code === 'BENCHMARK_LOG_FINALIZE_FAILED') metadata.databaseRetainedReason = 'benchmark_log_finalize_failed';
      if (error?.code === 'STAGE_TIMING_SAVE_FAILED') metadata.databaseRetainedReason = 'stage_timing_save_failed';
      else if (error?.code === 'BENCHMARK_LOG_FINALIZE_FAILED') metadata.databaseRetainedReason = 'benchmark_log_finalize_failed';
      if (apiLifecycle) {
        metadata.apiExitCode = apiLifecycle.state.exitCode;
        metadata.apiExitSignal = apiLifecycle.state.exitSignal;
        metadata.apiExited = apiLifecycle.state.exited;
        metadata.apiClosed = apiLifecycle.state.closed;
        metadata.apiGracefulShutdown = apiLifecycle.state.gracefulShutdown;
        metadata.apiShutdownAckReceived = apiLifecycle.state.shutdownAckReceived;
        metadata.stageTimingSummaryReceived = apiLifecycle.state.stageTimingSummaryReceived;
        metadata.stageTimingSummarySaved = apiLifecycle.state.stageTimingSummarySaved;
      }
      if (k6Lifecycle) {
        metadata.k6ExitCode = k6Lifecycle.state.exitCode;
        metadata.k6ExitSignal = k6Lifecycle.state.exitSignal;
        metadata.k6Exited = k6Lifecycle.state.exited;
        metadata.k6Closed = k6Lifecycle.state.closed;
      }
    } finally {
      try { await admin.end(); } catch { console.warn('WARNING: database administration connection did not close cleanly.'); }
      if (!server || apiLifecycle?.state.closed) await finishLogStream(log);
      readToken = undefined;
      metadata.finishedAt = new Date().toISOString();
      try { save(folder, 'environment.json', metadata); }
      catch { cleanupError ||= new Error('Could not save redacted run metadata.'); console.warn('WARNING: Run metadata could not be saved.'); }
      console.log(`Artifacts: ${path.relative(root, folder)}`);
      process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);
    }
  }
  if (runError && cleanupError) console.warn('WARNING: Cleanup also encountered a problem; preserving the original benchmark error.');
  if (runError) throw runError;
  if (cleanupError) throw cleanupError;
}
if (require.main === module) main().catch(error => {
  console.error(runnerErrorMessage(error));
  process.exitCode = 1;
});
module.exports = { EXPECTED_TEST_POSTGRES_PORT, assertLoopbackApiUrl, createSyntheticAdmin, dropOwnedDatabase, finishLogStream, k6Environment, localAdminUrl, loginForRead, preflightResponseMatches, randomTestPassword, recordFailureRead, recordFailureStage, runnerErrorMessage, serverEnvironment };
