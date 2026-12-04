// Runs only the geography integration test against a disposable DB on the
// dedicated performance PostgreSQL container. This file intentionally does
// not load dotenv or read any .env file.
'use strict';

const { randomBytes } = require('node:crypto');
const { readFileSync, existsSync } = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { Client } = require('pg');

const TEST_FILE = 'tests/integration/geography.test.ts';
const MIGRATION_FILE = 'prisma/migrations/20261024214005_init_qaryati/migration.sql';
const DATABASE_NAME_PATTERN = /^qaryati_test_[a-f0-9]{16}$/;
const OUTPUT_LIMIT = 4 * 1024 * 1024;
const EXIT_TIMEOUT_MS = 10_000;
const CLOSE_TIMEOUT_MS = 10_000;

function dockerContainer(name) {
  const format = '{{.Id}}|{{.Name}}|{{.State.Running}}|{{json .NetworkSettings.Ports}}';
  const output = execFileSync('docker', ['inspect', '--format', format, name], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  }).trim();
  const first = output.indexOf('|');
  const second = output.indexOf('|', first + 1);
  const third = output.indexOf('|', second + 1);
  if (first < 0 || second < 0 || third < 0) throw new Error('docker_inspect_invalid_output');
  return {
    id: output.slice(0, first),
    name: output.slice(first + 1, second),
    running: output.slice(second + 1, third) === 'true',
    ports: JSON.parse(output.slice(third + 1)),
  };
}

function hasExactPublishedPort(container, hostPort, hostIp) {
  const bindings = container.ports?.['5432/tcp'];
  return Array.isArray(bindings) && bindings.length === 1 &&
    bindings[0].HostPort === String(hostPort) &&
    (hostIp === undefined || bindings[0].HostIp === hostIp);
}

function verifyDockerIsolation() {
  const performance = dockerContainer('qaryati-performance-postgres-1');
  const project = dockerContainer('qaryati-postgres');
  if (performance.name !== '/qaryati-performance-postgres-1' || !performance.running ||
      !hasExactPublishedPort(performance, 55437, '127.0.0.1')) {
    throw new Error('performance_postgres_container_or_port_not_verified');
  }
  if (project.name !== '/qaryati-postgres' || !project.running ||
      !hasExactPublishedPort(project, 5433) || performance.id === project.id) {
    throw new Error('project_postgres_container_separation_not_verified');
  }
}

function adminConnectionUrl() {
  // Prefer the dedicated performance variable; retain compatibility with the
  // integration runner's existing variable name. Never fall back to DATABASE_URL.
  const raw = process.env.PERF_ADMIN_DATABASE_URL || process.env.TEST_ADMIN_DATABASE_URL;
  if (!raw) throw new Error('missing_test_admin_database_url');
  let url;
  try { url = new URL(raw); } catch { throw new Error('invalid_test_admin_database_url'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      url.hostname !== '127.0.0.1' || url.port !== '55437' ||
      url.pathname !== '/postgres') {
    throw new Error('test_admin_database_target_rejected');
  }
  return url;
}

function lifecycle(child) {
  const state = { exitSeen: false, closeSeen: false, exitCode: null, exitSignal: null, error: null };
  const waiters = new Set();
  const notify = () => {
    for (const waiter of [...waiters]) {
      if (waiter.predicate()) {
        clearTimeout(waiter.timer);
        waiters.delete(waiter);
        waiter.resolve(true);
      }
    }
  };
  child.on('exit', (code, signal) => {
    state.exitSeen = true;
    state.exitCode = code;
    state.exitSignal = signal;
    notify();
  });
  child.on('close', () => {
    state.closeSeen = true;
    notify();
  });
  child.on('error', error => { state.error = error; notify(); });
  return {
    state,
    waitFor(predicate, timeoutMs) {
      if (predicate()) return Promise.resolve(true);
      if (state.error && child.pid === undefined) return Promise.resolve(false);
      return new Promise(resolve => {
        const waiter = { predicate, resolve, timer: null };
        waiter.timer = setTimeout(() => { waiters.delete(waiter); resolve(false); }, timeoutMs);
        waiters.add(waiter);
      });
    },
    get pendingWaiterCount() { return waiters.size; },
  };
}

async function waitForCompleteClose(life, totalMs) {
  const deadline = Date.now() + totalMs;
  const exitSeen = await life.waitFor(() => life.state.exitSeen, Math.max(0, deadline - Date.now()));
  if (!exitSeen) return false;
  const closeSeen = await life.waitFor(() => life.state.closeSeen, Math.max(0, deadline - Date.now()));
  return closeSeen && life.state.exitSeen;
}

async function stopTestProcess(child, life) {
  if (life.state.exitSeen && life.state.closeSeen) return true;
  let closed = await waitForCompleteClose(life, EXIT_TIMEOUT_MS);
  if (!closed && !life.state.exitSeen) {
    try { child.kill('SIGTERM'); } catch { /* Confirmation comes from lifecycle events. */ }
    closed = await waitForCompleteClose(life, EXIT_TIMEOUT_MS);
  }
  if (!closed && !life.state.exitSeen) {
    try { child.kill('SIGKILL'); } catch { /* Confirmation comes from lifecycle events. */ }
    closed = await waitForCompleteClose(life, CLOSE_TIMEOUT_MS);
  }
  if (!closed && life.state.exitSeen) {
    closed = await life.waitFor(() => life.state.closeSeen, CLOSE_TIMEOUT_MS);
  }
  return closed && life.state.exitSeen && life.state.closeSeen;
}

function redactOutput(value, knownUrls) {
  let text = value;
  for (const url of knownUrls) text = text.split(url).join('[redacted database URL]');
  return text
    .replace(/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, '[redacted database URL]')
    .replace(/\b(password|token|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]');
}

function spawnGeographyTest(databaseUrl, adminUrl) {
  const childEnv = { ...process.env };
  for (const key of ['PERF_ADMIN_DATABASE_URL', 'TEST_ADMIN_DATABASE_URL', 'PILOT_DATABASE_URL']) delete childEnv[key];
  let dotenvPath;
  do {
    dotenvPath = join(tmpdir(), `qaryati-no-dotenv-${randomBytes(16).toString('hex')}.env`);
  } while (existsSync(dotenvPath));
  // src/server.ts imports dotenv/config. Point that loader at a unique path
  // which does not exist, so it cannot fall back to or read the project .env.
  childEnv.DOTENV_CONFIG_PATH = dotenvPath;
  childEnv.DATABASE_URL = databaseUrl;
  childEnv.TEST_DATABASE_URL = databaseUrl;
  childEnv.RUN_AUTH_DB_TESTS = '0';
  childEnv.NODE_ENV = 'development';
  childEnv.ENABLE_GEOGRAPHY_LOCAL_WRITES = 'true';
  childEnv.ENABLE_VILLAGE_DELETE_TEST = 'true';

  const child = spawn(process.execPath, ['--import', 'tsx', '--test', TEST_FILE], {
    cwd: process.cwd(), env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  const life = lifecycle(child);
  let stdout = '';
  let stderr = '';
  let outputTruncated = false;
  const collect = target => chunk => {
    if (target.length < OUTPUT_LIMIT) target.value += chunk.toString('utf8').slice(0, OUTPUT_LIMIT - target.length);
    else outputTruncated = true;
  };
  const out = { value: '', get length() { return this.value.length; } };
  const err = { value: '', get length() { return this.value.length; } };
  child.stdout.on('data', collect(out));
  child.stderr.on('data', collect(err));
  const finishOutput = () => {
    stdout = redactOutput(out.value, [adminUrl, databaseUrl]);
    stderr = redactOutput(err.value, [adminUrl, databaseUrl]);
    if (stdout) process.stdout.write(stdout);
    if (stderr) process.stderr.write(stderr);
    if (outputTruncated) process.stderr.write('\n[runner] test output truncated safely\n');
  };
  return { child, life, finishOutput };
}

async function main() {
  // All target checks happen before the first PostgreSQL connection.
  const baseUrl = adminConnectionUrl();
  verifyDockerIsolation();

  const dbName = `qaryati_test_${randomBytes(8).toString('hex')}`;
  if (!DATABASE_NAME_PATTERN.test(dbName)) throw new Error('generated_database_name_invalid');
  const admin = new Client({ connectionString: baseUrl.toString() });
  let databaseCreated = false;
  let testProcess = null;
  let testClosed = true;
  let cleanupError = null;
  let exitStatus = 1;
  const testUrl = new URL(baseUrl);
  testUrl.pathname = `/${dbName}`;
  const databaseUrl = testUrl.toString();

  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${dbName}"`);
    databaseCreated = true;
    const migrationSql = readFileSync(MIGRATION_FILE, 'utf8');
    const db = new Client({ connectionString: databaseUrl });
    try {
      await db.connect();
      await db.query(migrationSql);
    } finally {
      await db.end();
    }

    testProcess = spawnGeographyTest(databaseUrl, baseUrl.toString());
    testClosed = await stopTestProcess(testProcess.child, testProcess.life);
    testProcess.finishOutput();
    if (!testClosed) throw new Error('test_process_exit_or_close_unconfirmed');
    if (testProcess.life.state.exitCode !== 0 || testProcess.life.state.exitSignal !== null) {
      throw new Error('geography_test_failed');
    }
    exitStatus = 0;
  } catch (error) {
    const safeCode = error && typeof error.message === 'string' && /^[a-z0-9_]+$/.test(error.message)
      ? error.message : 'geography_runner_failed';
    process.stderr.write(`[runner] ${safeCode}\n`);
  } finally {
    // A created database is dropped only after the test process has emitted
    // both exit and close. Otherwise retain it for safe manual inspection.
    if (databaseCreated && testClosed) {
      try {
        await admin.query(`DROP DATABASE "${dbName}"`);
      } catch {
        cleanupError = 'temporary_database_drop_failed';
      }
    } else if (databaseCreated) {
      cleanupError = 'temporary_database_retained_process_close_unconfirmed';
    }
    try { await admin.end(); } catch { cleanupError ||= 'admin_connection_close_failed'; }
    if (cleanupError) process.stderr.write(`[runner] cleanup: ${cleanupError}\n`);
  }
  process.exitCode = exitStatus || (cleanupError ? 1 : 0);
}

main().catch(() => {
  process.stderr.write('[runner] geography_runner_failed_before_database_setup\n');
  process.exitCode = 1;
});
