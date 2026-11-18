// Separate from k6: instrumented serial diagnostics must not contaminate load baselines.
const pg = require('pg');
const { randomBytes } = require('node:crypto');
const { mkdirSync, writeFileSync, existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const path = require('node:path');
const { localAdminUrl } = require('./run-read.cjs');
const { assertOwnedDatabase, seedFixture } = require('./fixture.cjs');
const { observePg, explainSelect } = require('./observe-pg.cjs');

const root = path.resolve(__dirname, '../..');
function stats(values) {
  const sorted = [...values].sort((a,b) => a-b);
  const position = (sorted.length - 1) * 0.95;
  return { count: sorted.length, avg: sorted.reduce((a,b) => a+b,0) / sorted.length, min: sorted[0], max: sorted.at(-1), p95: sorted[Math.floor(position)] + (sorted[Math.ceil(position)] - sorted[Math.floor(position)]) * (position % 1) };
}
const write = (folder, value) => writeFileSync(path.join(folder, 'search-profile.json'), JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v, 2) + '\n');

async function main() {
  const adminUrl = localAdminUrl(process.env.PERF_ADMIN_DATABASE_URL);
  if (!existsSync(path.join(root, 'dist/server.js'))) throw new Error('Build the application before profiling.');
  const name = `qaryati_perf_${randomBytes(8).toString('hex')}`;
  const url = new URL(adminUrl); url.pathname = `/${name}`;
  assertOwnedDatabase(url.toString(), name);
  const folder = path.join(__dirname, 'results', 'profile-' + new Date().toISOString().replace(/[:.]/g,'-'));
  mkdirSync(folder, { recursive: true });
  const report = { startedAt: new Date().toISOString(), sourceCommit: spawnSync('git',['rev-parse','HEAD'],{ cwd: root, encoding:'utf8' }).stdout.trim(), mode: 'serial-instrumented-search-diagnostics-not-k6', database: { host: url.hostname, port: url.port, admin: adminUrl.pathname.slice(1), owned: name }, node: process.version, cleanupComplete: false, requests: [], cases: [], connectionProbes: [] };
  const admin = new pg.Client({ connectionString: adminUrl.toString(), connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  let created = false, server, prisma, restore = () => {}, active = null;
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${name}"`); created = true;
    const fixture = await seedFixture(url.toString(), name);
    report.fixture = fixture.counts; report.postgresVersion = fixture.postgresVersion; report.indexes = fixture.indexes;
    // Override before import. Never import or connect the application against a development URL.
    process.env.DATABASE_URL = url.toString();
    process.env.NODE_ENV = 'test';
    process.env.ENABLE_GEOGRAPHY_LOCAL_WRITES = 'false';
    process.env.ENABLE_VILLAGE_DELETE_TEST = 'false';
    restore = observePg(pg, () => active);
    const imported = performance.now();
    const { app } = require('../../dist/server.js');
    ({ prisma } = require('../../dist/shared/prisma.js'));
    report.applicationImportMs = performance.now() - imported;
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${server.address().port}/api/v1`;
    const areas = new pg.Client({ connectionString: url.toString(), connectionTimeoutMillis: 5000, statement_timeout: 10000 });
    await areas.connect();
    const firstArea = (await areas.query('SELECT administrative_area_id FROM "Villages" WHERE id=$1',[fixture.ids[0]])).rows[0].administrative_area_id;
    await areas.end();
    const cases = [
      { name: 'english', search: 'Synthetic Village 00', sort:'name_en', total:99 },
      { name: 'english_lowercase', search:'synthetic village 00', sort:'name_en', total:99 },
      { name: 'english_area', search:'Synthetic Village 00', sort:'name_en', governorate_id:firstArea, total:25 },
      { name: 'english_page10', search:'Synthetic Village 00', sort:'name_en', page:10, total:99 },
      { name: 'english_id_sort', search:'Synthetic Village 00', sort:'id', total:99 },
      { name: 'arabic', search:'قرية اختبار 1', sort:'name_ar', total:112 },
      { name: 'arabic_all', search:'قرية اختبار', sort:'name_ar', total:1000 },
      { name: 'arabic_page100', search:'قرية اختبار', sort:'name_ar', page:100, total:1000 },
      { name: 'unmatched', search:'NO_SYNTHETIC_MATCH_ZZ', sort:'name_en', total:0 },
      { name: 'additional_name_not_searched', search:'Synthetic Alias 1-1', sort:'name_en', total:0 },
    ];
    async function request(config, phase) {
      const params = new URLSearchParams({ search:config.search, sort:config.sort, order:'asc', page:String(config.page ?? 1), limit:'10' });
      if (config.governorate_id) params.set('governorate_id', String(config.governorate_id));
      const row = { case: config.name, phase, queries: [], acquisitions: [] };
      const start = performance.now(); active = row;
      try {
        const response = await fetch(`${base}/villages?${params}`, { redirect:'error', signal:AbortSignal.timeout(5000) });
        const body = await response.json();
        if (response.status !== 200 || body.pagination.total !== config.total) throw new Error('Profile fixture/response mismatch.');
        row.responseRows = body.data.length; row.total = body.pagination.total;
        row.httpIncludingJsonMs = performance.now() - start;
        row.driverQuerySumMs = row.queries.reduce((sum,q) => sum+q.driverWallMs,0);
        row.poolAcquireSumMs = row.acquisitions.reduce((sum,a) => sum+a.acquireWallMs,0);
        report.requests.push(row);
      } finally { active = null; }
      return row;
    }
    await request(cases[0], 'cold-application-and-pool-not-cold-db');
    for (const config of cases) {
      for (let i=0;i<3;i++) await request(config, 'warmup-excluded');
      const requests = [];
      for (let i=0;i<10;i++) requests.push(await request(config,'measured-serial'));
      const selects = requests[0].queries.filter(q => /^\s*SELECT\b/i.test(q.sql));
      if (selects.length !== 2) throw new Error('Expected the real page and count queries; inspect query trace.');
      report.cases.push({ ...config, requests: requests.length, httpIncludingJsonMs: stats(requests.map(r=>r.httpIncludingJsonMs)), driverQuerySumMs:stats(requests.map(r=>r.driverQuerySumMs)), poolAcquireSumMs:stats(requests.map(r=>r.poolAcquireSumMs)), sqlStatementsPerRequest:requests[0].queries.map(q=>q.sql), capturedSelects: selects, explains: [] });
    }
    restore(); // Do not instrument EXPLAIN or fresh-connection controls.
    const db = new pg.Client({ connectionString:url.toString(), connectionTimeoutMillis:5000, statement_timeout:5000 });
    await db.connect();
    try {
      await db.query('BEGIN READ ONLY');
      await db.query("SET LOCAL lock_timeout='1s'");
      await db.query("SET LOCAL statement_timeout='5s'");
      for (const config of report.cases) {
        for (const select of config.capturedSelects) {
          const plans = [];
          for (let i=0;i<5;i++) plans.push((await db.query(explainSelect(select.sql),select.params)).rows[0]['QUERY PLAN'][0]);
          config.explains.push({ sql:select.sql, params:select.params, executionMs:stats(plans.map(p=>p['Execution Time'])), planningMs:stats(plans.map(p=>p['Planning Time'])), plans });
        }
      }
      await db.query('ROLLBACK');
      const select1 = [];
      for (let i=0;i<20;i++) { const start=performance.now(); await db.query('SELECT 1'); select1.push(performance.now()-start); }
      report.persistentConnectionSelect1Ms = stats(select1);
    } finally { await db.end(); }
    for (let i=0;i<5;i++) {
      const client = new pg.Client({ connectionString:url.toString(), connectionTimeoutMillis:5000, statement_timeout:5000 });
      const start = performance.now();
      try { await client.connect(); const connected = performance.now(); await client.query('SELECT 1'); report.connectionProbes.push({ connectMs:connected-start, firstSelect1Ms:performance.now()-connected }); }
      finally { await client.end(); }
    }
    report.status = 'passed';
  } catch (error) {
    report.status = 'failed'; report.errorCode = error.code ?? error.name;
    throw error;
  } finally {
    active = null; restore();
    if (server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
    if (prisma) await prisma.$disconnect();
    try { if (created) { assertOwnedDatabase(url.toString(),name); await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`); } report.cleanupComplete = true; }
    finally { await admin.end(); report.finishedAt = new Date().toISOString(); write(folder,report); console.log(`Profile artifact: ${path.relative(root,folder)}/search-profile.json`); }
  }
}
if (require.main === module) main().catch(error => { console.error(error.code ? `Search profile failed (${error.code}).` : error.message.replace(/postgres(?:ql)?:\/\/\S+/g,'[redacted]')); process.exitCode=1; });
