const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync, fork } = require('node:child_process');
const { mkdirSync, writeFileSync, createWriteStream, existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {
  EXPECTED_TEST_POSTGRES_PORT,
  assertLoopbackApiUrl, createSyntheticAdmin, dropOwnedDatabase, k6Environment,
  localAdminUrl, loginForRead, runnerErrorMessage, serverEnvironment,
} = require('./run-read.cjs');
const { assertOwnedDatabase, seedFixture } = require('./fixture.cjs');
const { createApiLifecycle, createProcessLifecycle, stopBothAndDrop } = require('./process-cleanup.cjs');

const root = path.resolve(__dirname, '../..');
const save = (folder, name, value) => writeFileSync(path.join(folder, name), JSON.stringify(value, null, 2) + '\n');
const failureStages = new Set(['database setup', 'fixture setup', 'admin setup', 'API startup', 'login', 'write preflight', 'k6 execution', 'cleanup']);
const failureOperations = new Set(['create', 'update']);

function recordFailureStage(metadata, stage) {
  if (failureStages.has(stage)) metadata.failureStage = stage;
}

function recordFailureOperation(metadata, operation) {
  if (failureOperations.has(operation)) metadata.failureOperation = operation;
}

function parseResponseBody(response) {
  try { return JSON.parse(response); } catch { return null; }
}

const allowedTimingStages = new Set([
  'tx.village.create', 'createAuditLog', 'transaction', 'serviceCreate',
]);

function validateStageTimingSummary(summary) {
  if (!summary || typeof summary !== 'object' || !summary.stages || typeof summary.stages !== 'object') return null;
  const clean = { stages: {} };
  for (const [name, stats] of Object.entries(summary.stages)) {
    if (!allowedTimingStages.has(name) || !stats || typeof stats !== 'object') return null;
    const keys = Object.keys(stats).sort();
    if (keys.join(',') !== 'average,count,max,p50,p95') return null;
    if (!Number.isSafeInteger(stats.count) || stats.count < 1) return null;
    for (const key of ['average', 'max', 'p50', 'p95']) {
      if (typeof stats[key] !== 'number' || !Number.isFinite(stats[key]) || stats[key] < 0) return null;
    }
    clean.stages[name] = { count: stats.count, average: stats.average, p50: stats.p50, p95: stats.p95, max: stats.max };
  }
  return clean;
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

function saveStageTimingSummary(folder, summary) {
  const clean = validateStageTimingSummary(summary);
  if (!clean) return false;
  save(folder, 'stage-timings.json', clean);
  return true;
}

function createdIdIsValid(body) {
  return Number.isSafeInteger(body?.data?.id) && body.data.id > 0 && body.data.id <= 2147483647;
}

function updatedVillageIsValid(body, expectedId) {
  return Number.isSafeInteger(expectedId) && expectedId > 0 && body?.id === expectedId;
}

async function preflightWrite(baseUrl, token, governorateId) {
  const suffix = randomBytes(8).toString('hex');
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const createPayload = { name_ar: `قرية اختبار preflight-${suffix}`, name_en: `Synthetic Write Preflight ${suffix}`, governorate_id: governorateId };
  let response;
  try {
    response = await fetch(`${baseUrl}/villages`, { method: 'POST', headers, body: JSON.stringify(createPayload), redirect: 'error', signal: AbortSignal.timeout(5000) });
  } catch { throw Object.assign(new Error('Write preflight failed safely.'), { operation: 'create' }); }
  let body;
  try { body = await response.json(); } catch { throw Object.assign(new Error('Write preflight failed safely.'), { operation: 'create' }); }
  if (response.status !== 201 || !createdIdIsValid(body)) throw Object.assign(new Error('Write preflight failed safely.'), { operation: 'create' });

  const villageId = body.data.id;
  try {
    response = await fetch(`${baseUrl}/villages/${villageId}`, {
      method: 'PATCH', headers,
      body: JSON.stringify({ name_en: `Synthetic Write Preflight Updated ${suffix}` }),
      redirect: 'error', signal: AbortSignal.timeout(5000),
    });
  } catch { throw Object.assign(new Error('Write preflight failed safely.'), { operation: 'update' }); }
  try { body = await response.json(); } catch { throw Object.assign(new Error('Write preflight failed safely.'), { operation: 'update' }); }
  if (response.status !== 200 || !updatedVillageIsValid(body, villageId)) throw Object.assign(new Error('Write preflight failed safely.'), { operation: 'update' });
}

function parseFailureOperation(folder) {
  try {
    const report = JSON.parse(readFileSync(path.join(folder, 'write-diagnostics.json'), 'utf8'));
    return failureOperations.has(report.failureOperation) ? report.failureOperation : null;
  } catch { return null; }
}

async function findSyntheticGovernorateId(databaseUrl, ownedName) {
  assertOwnedDatabase(databaseUrl, ownedName);
  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
  try {
    await client.connect();
    const result = await client.query('SELECT id FROM "Administrative_Areas" WHERE name_en = $1 AND area_type = $2 ORDER BY id LIMIT 1', ['Synthetic Area 1', 'governorate']);
    const id = result.rows[0]?.id;
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Synthetic fixture area was not found.');
    return id;
  } finally { await client.end(); }
}

async function main() {
  const adminUrl = localAdminUrl(process.env.PERF_ADMIN_DATABASE_URL);
  if (Number(adminUrl.port) !== EXPECTED_TEST_POSTGRES_PORT) throw new Error('Write benchmark requires the fixed dedicated PostgreSQL test port.');
  if (process.env.BASE_URL || process.env.VILLAGE_IDS || process.env.PERF_GOVERNORATE_ID) throw new Error('BASE_URL and fixture IDs are managed by the isolated runner; unset overrides.');
  const { writeSettings } = await import('./write-config.mjs');
  const settings = writeSettings({
    PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', PERF_WRITE_TOKEN: 'preflight-only',
    PERF_RUN_ID: '0123456789abcdef', PERF_GOVERNORATE_ID: '1', PERF_VUS: process.env.PERF_VUS, PERF_SECONDS: process.env.PERF_SECONDS,
  });
  const probe = spawnSync('k6', ['version'], { encoding: 'utf8', timeout: 5000, env: k6Environment(process.env) });
  if (probe.error || probe.status !== 0) throw new Error('k6 is unavailable. No benchmark/database was started. Install k6 separately.');
  if (!existsSync(path.join(root, 'dist/server.js'))) throw new Error('Run npm run build before the benchmark.');

  const folder = path.join(__dirname, 'results', new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(3).toString('hex'));
  mkdirSync(folder, { recursive: true });
  const ownedName = `qaryati_perf_${randomBytes(8).toString('hex')}`;
  const testUrl = new URL(adminUrl); testUrl.pathname = `/${ownedName}`;
  assertOwnedDatabase(testUrl.toString(), ownedName);
  const admin = new Client({ connectionString: adminUrl.toString(), connectionTimeoutMillis: 5000, statement_timeout: 15000 });
  let created = false, server, apiLifecycle, k6, k6Lifecycle, interrupted = false, writeToken, testAdmin, failureOperation, stageTimingSummary;
  const runId = randomBytes(8).toString('hex');
  const interrupt = () => { interrupted = true; k6?.kill('SIGTERM'); };
  process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
  const log = createWriteStream(path.join(folder, 'server.log'));
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? 'unavailable';
  const metadata = {
    startedAt: new Date().toISOString(), mode: 'k6-authenticated-write-benchmark', benchmarkExecuted: false,
    gitCommit: git('rev-parse', 'HEAD'), workingTreeDirty: Boolean(git('status', '--porcelain')),
    node: process.version, platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model,
    logicalCpus: os.cpus().length, totalMemoryBytes: os.totalmem(), k6Version: probe.stdout.trim(),
    profile: { vus: settings.vus, seconds: settings.seconds, pauseSeconds: 1 }, fixture: { syntheticGovernorates: 4 }, cleanupComplete: false,
    k6ExitCode: null, k6ExitSignal: null, k6Exited: false, k6Closed: false,
    apiExitCode: null, apiExitSignal: null, apiExited: false, apiClosed: false,
    apiGracefulShutdown: false, apiShutdownAckReceived: false,
    stageTimingSummaryReceived: false, stageTimingSummarySaved: false,
  };
  let stage = 'database setup', runError, cleanupError;
  save(folder, 'environment.json', metadata);
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${ownedName}"`); created = true;
    stage = 'fixture setup';
    await seedFixture(testUrl.toString(), ownedName);
    const governorateId = await findSyntheticGovernorateId(testUrl.toString(), ownedName);
    metadata.syntheticGovernorateId = governorateId;
    stage = 'admin setup';
    testAdmin = await createSyntheticAdmin(testUrl.toString(), ownedName);
    stage = 'API startup';
    server = fork(path.join(__dirname, 'server.cjs'), [], {
      cwd: root, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: serverEnvironment(
        process.env,
        testUrl.toString(),
        randomBytes(32).toString('base64url'),
        path.join(os.tmpdir(), `qaryati-performance-no-env-${randomBytes(16).toString('hex')}`),
        true,
      ),
    });
    apiLifecycle = createApiLifecycle(server, {
      validateStageTimingSummary,
      onStageTimingSummary(summary) {
        if (!saveStageTimingSummary(folder, summary)) throw new Error('Invalid stage timing summary.');
      },
    });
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
    writeToken = await loginForRead(baseUrl, testAdmin.email, testAdmin.password);
    testAdmin.password = undefined;
    stage = 'write preflight';
    try { await preflightWrite(baseUrl, writeToken, governorateId); }
    catch (error) { failureOperation = error?.operation; throw new Error('Write preflight failed safely.'); }
    if (interrupted) throw new Error('Run interrupted before load.');

    stage = 'k6 execution';
    const args = ['run', path.join(__dirname, 'write.k6.js')];
    const childEnv = k6Environment(process.env, writeToken);
    childEnv.PERF_WRITE_TOKEN = childEnv.PERF_READ_TOKEN;
    delete childEnv.PERF_READ_TOKEN;
    Object.assign(childEnv, {
      K6_NO_USAGE_REPORT: 'true', PERF_ISOLATED: 'true', BASE_URL: baseUrl,
      PERF_RUN_ID: runId, PERF_GOVERNORATE_ID: String(governorateId),
      PERF_VUS: String(settings.vus), PERF_SECONDS: String(settings.seconds),
    });
    k6 = spawn('k6', args, { cwd: folder, stdio: 'inherit', env: childEnv });
    k6Lifecycle = createProcessLifecycle(k6);
    metadata.benchmarkExecuted = true;
    const status = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { k6.kill('SIGTERM'); reject(new Error('k6 exceeded the bounded runtime.')); }, (settings.seconds + 30) * 1000);
      k6.once('error', error => { clearTimeout(timer); reject(error); });
      k6.once('exit', code => { clearTimeout(timer); resolve(code); });
    });
    metadata.k6ExitCode = status;
    if (status !== 0) {
      failureOperation = parseFailureOperation(folder);
      throw new Error('k6 failed or provisional thresholds were exceeded; retain artifacts for diagnosis.');
    }
    console.log('Authenticated write benchmark completed.');
  } catch (error) {
    recordFailureStage(metadata, stage);
    recordFailureOperation(metadata, failureOperation || error?.operation);
    runError = error;
  } finally {
    try {
      stage = 'cleanup';
      if (testAdmin) testAdmin.password = undefined;
      const cleanup = await stopBothAndDrop({
        k6, k6Lifecycle, api: server,
        apiLifecycle,
        apiOptions: { validateStageTimingSummary },
        beforeDrop: () => finishLogStream(log),
        dropDatabase: () => dropOwnedDatabase(admin, testUrl.toString(), ownedName, created),
        warn: message => console.warn(message),
      });
      stageTimingSummary = cleanup.stageTimingSummary;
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
      if (k6Lifecycle) {
        metadata.k6ExitCode = k6Lifecycle.state.exitCode;
        metadata.k6ExitSignal = k6Lifecycle.state.exitSignal;
        metadata.k6Exited = k6Lifecycle.state.exited;
        metadata.k6Closed = k6Lifecycle.state.closed;
      }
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
      console.warn('WARNING: Cleanup did not complete; inspect the redacted run metadata before manual recovery.');
    } finally {
      try { await admin.end(); } catch { console.warn('WARNING: database administration connection did not close cleanly.'); }
      if (!server || apiLifecycle?.state.closed) await finishLogStream(log);
      writeToken = undefined;
      if (stageTimingSummary) {
        metadata.stageTimingSummarySaved = apiLifecycle?.state.stageTimingSummarySaved === true;
      } else if (server && !metadata.stageTimingSummaryReceived) {
        console.warn('WARNING: API stage timing summary was not received; no stage-timings.json was created.');
      }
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

module.exports = { createdIdIsValid, finishLogStream, parseResponseBody, recordFailureOperation, recordFailureStage, saveStageTimingSummary, updatedVillageIsValid, validateStageTimingSummary };
