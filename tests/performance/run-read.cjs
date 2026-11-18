const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const { spawn, spawnSync, fork } = require('node:child_process');
const { mkdirSync, writeFileSync, createWriteStream, existsSync } = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { assertOwnedDatabase, seedFixture } = require('./fixture.cjs');

const root = path.resolve(__dirname, '../..');
const save = (folder, name, value) => writeFileSync(path.join(folder, name), JSON.stringify(value, null, 2) + '\n');

function localAdminUrl(value) {
  if (!value) throw new Error('Set PERF_ADMIN_DATABASE_URL explicitly; local .env/DATABASE_URL is never used.');
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('Benchmark PostgreSQL must be on loopback in a dedicated test environment.');
  }
  return url;
}

function k6Environment(env) {
  // Do not inherit local database credentials, tokens, k6 cloud/output settings or external proxy settings.
  const allowed = ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA'];
  return Object.fromEntries(allowed.filter(key => env[key] !== undefined).map(key => [key, env[key]]));
}

async function stopServer(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  await new Promise(resolve => {
    const timer = setTimeout(() => { child.kill(); resolve(); }, 5000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    if (child.connected) child.send('shutdown'); else child.kill();
  });
}

async function main() {
  const smoke = process.argv.includes('--smoke');
  const adminUrl = localAdminUrl(process.env.PERF_ADMIN_DATABASE_URL);
  if (process.env.BASE_URL || process.env.VILLAGE_IDS) throw new Error('BASE_URL and VILLAGE_IDS are managed by the isolated runner; unset overrides.');
  const { readSettings } = await import('./read-config.mjs');
  const load = readSettings({ PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', VILLAGE_IDS: '1', PERF_VUS: process.env.PERF_VUS, PERF_SECONDS: process.env.PERF_SECONDS });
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
  let created = false, server, k6, interrupted = false;
  const interrupt = () => { interrupted = true; k6?.kill(); };
  process.once('SIGINT', interrupt); process.once('SIGTERM', interrupt);
  const log = createWriteStream(path.join(folder, 'server.log'));
  const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout?.trim() ?? 'unavailable';
  const metadata = { startedAt: new Date().toISOString(), mode: smoke ? 'harness-smoke-only' : 'k6-read-benchmark', benchmarkExecuted: false, gitCommit: git('rev-parse', 'HEAD'), workingTreeDirty: Boolean(git('status', '--porcelain')), node: process.version, platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, totalMemoryBytes: os.totalmem(), k6Version, profile: { vus: load.vus, seconds: load.seconds, pauseSeconds: 1 }, cleanupComplete: false };
  save(folder, 'environment.json', metadata);
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${ownedName}"`); created = true;
    const fixture = await seedFixture(testUrl.toString(), ownedName);
    metadata.fixture = fixture.counts; metadata.postgresVersion = fixture.postgresVersion;
    save(folder, 'query-plans.json', { description: 'Planner estimates for representative SQL, not EXPLAIN ANALYZE timings or an exact Prisma SQL trace.', plans: fixture.plans, indexes: fixture.indexes });
    if (interrupted) throw new Error('Run interrupted before load.');
    server = fork(path.join(__dirname, 'server.cjs'), [], {
      cwd: root, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: { ...process.env, DATABASE_URL: testUrl.toString(), NODE_ENV: 'test', ENABLE_GEOGRAPHY_LOCAL_WRITES: 'false', ENABLE_VILLAGE_DELETE_TEST: 'false' },
    });
    server.stdout.pipe(log, { end: false }); server.stderr.pipe(log, { end: false });
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Isolated API startup timed out.')), 15000);
      server.once('message', message => { clearTimeout(timer); resolve(message.port); });
      server.once('error', error => { clearTimeout(timer); reject(error); });
      server.once('exit', () => { clearTimeout(timer); reject(new Error('Isolated API exited before startup.')); });
    });
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;
    const paths = ['/villages?limit=10', '/villages?search=Synthetic%20Village%2000&limit=10', `/villages/${fixture.ids[0]}`, `/villages/${fixture.ids[0]}/geography`];
    for (const route of paths) {
      const res = await fetch(baseUrl + route, { redirect: 'error', signal: AbortSignal.timeout(5000) });
      const body = await res.json();
      if (res.status !== 200 || (route.includes('?') ? !body.data?.length : body.id !== fixture.ids[0])) throw new Error('Fixture preflight failed.');
      if (route === paths[0] && body.pagination.total !== fixture.counts.villages) throw new Error('Unexpected list fixture count.');
      if (route === paths[1] && body.pagination.total !== 99) throw new Error('Unexpected search fixture count.');
      if (route.endsWith('/geography') && (body.names?.length !== 2 || body.neighbors?.length !== 1 || !body.administrative_area)) throw new Error('Unexpected geography fixture shape.');
    }
    metadata.preflightReads = paths.length;
    save(folder, 'environment.json', metadata);
    if (interrupted) throw new Error('Run interrupted before load.');
    if (!smoke) {
      const args = ['run', path.join(__dirname, 'read.k6.js')];
      if (process.env.PERF_RAW === 'true') args.splice(1, 0, '--out', 'json=timeseries.json');
      k6 = spawn('k6', args, { cwd: folder, stdio: 'inherit', env: {
        ...k6Environment(process.env), K6_NO_USAGE_REPORT: 'true', PERF_ISOLATED: 'true', BASE_URL: baseUrl,
        VILLAGE_IDS: fixture.ids.slice(0, 20).join(','), PERF_VUS: String(load.vus), PERF_SECONDS: String(load.seconds),
      } });
      metadata.benchmarkExecuted = true;
      const status = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { k6.kill(); reject(new Error('k6 exceeded the bounded runtime.')); }, (load.seconds + 30) * 1000);
        k6.once('error', error => { clearTimeout(timer); reject(error); });
        k6.once('exit', code => { clearTimeout(timer); resolve(code); });
      });
      metadata.k6ExitCode = status;
      if (status !== 0) throw new Error('k6 failed or provisional thresholds were exceeded; retain artifacts for diagnosis.');
    }
    console.log(smoke ? 'Four isolated fixture reads passed. This is not a load benchmark.' : 'Read benchmark completed.');
  } finally {
    if (k6 && k6.exitCode === null && k6.signalCode === null) k6.kill();
    await stopServer(server);
    try {
      if (created) { assertOwnedDatabase(testUrl.toString(), ownedName); await admin.query(`DROP DATABASE "${ownedName}" WITH (FORCE)`); }
      metadata.cleanupComplete = true;
    } finally {
      await admin.end(); log.end();
      metadata.finishedAt = new Date().toISOString(); save(folder, 'environment.json', metadata);
      console.log(`Artifacts: ${path.relative(root, folder)}`);
      process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);
    }
  }
}
if (require.main === module) main().catch(error => {
  // Never print connection strings, passwords or raw database error objects.
  console.error(error.code ? `Performance runner failed (${error.code}).` : error.message.replace(/postgres(?:ql)?:\/\/\S+/g, '[redacted connection]'));
  process.exitCode = 1;
});
module.exports = { localAdminUrl, k6Environment };
