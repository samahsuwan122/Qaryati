// Creates and drops only a fresh random database owned by this invocation.
require('dotenv/config');
const { Client } = require('pg');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
async function run(file) {
  const base = process.env.TEST_ADMIN_DATABASE_URL;
  if (!base) throw new Error('Set TEST_ADMIN_DATABASE_URL to a dedicated isolated PostgreSQL test service. DATABASE_URL is intentionally not used.');
  const dbName = `qaryati_test_${randomBytes(8).toString('hex')}`;
  const admin = new Client({ connectionString: base });
  let created = false;
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    created = true;
    const url = new URL(base); url.pathname = `/${dbName}`;
    const db = new Client({ connectionString: url.toString() });
    await db.connect();
    try { await db.query(readFileSync('prisma/migrations/20261024214005_init_qaryati/migration.sql', 'utf8')); }
    finally { await db.end(); }
    const child = spawnSync(process.execPath, ['--import', 'tsx', '--test', file], {
      stdio: 'inherit', env: { ...process.env, DATABASE_URL: url.toString(), TEST_DATABASE_URL: url.toString(), RUN_AUTH_DB_TESTS: file === 'tests/auth/audit-log.integration.test.ts' ? '1' : '0', NODE_ENV: 'development', ENABLE_GEOGRAPHY_LOCAL_WRITES: 'true', ENABLE_VILLAGE_DELETE_TEST: 'true' }
    });
    if (child.error) throw child.error;
    if (child.status !== 0) throw new Error('Integration test process failed.');
  } finally {
    if (created) await admin.query(`DROP DATABASE "${dbName}" WITH (FORCE)`);
    await admin.end();
  }
}
async function main() {
  // Each suite receives its own empty database, including the original suite.
  for (const file of ['tests/integration/geography.test.ts', 'tests/integration/geography-enrichment.test.ts', 'tests/integration/village-id-correction.test.ts', 'tests/integration/locality-descriptions.test.ts', 'tests/integration/village-governorate-order.test.ts', 'tests/integration/pilot-replacement.test.ts', 'tests/auth/audit-log.integration.test.ts', 'tests/integration/village-audit-auth.integration.test.ts']) await run(file);
}
main().catch(error => {
  const message = error instanceof Error ? error.message : '';
  const safeCause = message.startsWith('Set TEST_ADMIN_DATABASE_URL')
    ? message
    : (error && (error.code || error.name)) || 'Unknown error';
  console.error('Isolated integration run failed:', safeCause);
  process.exitCode = 1;
});
