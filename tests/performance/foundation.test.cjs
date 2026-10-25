const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const YAML = require('yaml');
const { assertOwnedDatabase } = require('./fixture.cjs');
const { localAdminUrl, k6Environment } = require('./run-read.cjs');

test('the performance harness refuses remote targets and unowned database mutations', async () => {
  const { readSettings } = await import('./read-config.mjs');
  const valid = { PERF_ISOLATED: 'true', BASE_URL: 'http://127.0.0.1:3000/api/v1', VILLAGE_IDS: '4,9' };
  assert.equal(readSettings(valid).vus, 2);
  for (const invalid of [{ PERF_ISOLATED: 'false' }, { BASE_URL: 'https://example.com/api/v1' }, { BASE_URL: 'http://127.0.0.1:3000/api/v1@external.example' }, { BASE_URL: 'http://127.0.0.1:99999/api/v1' }, { PERF_VUS: '6' }, { PERF_SECONDS: '61' }, { VILLAGE_IDS: '0' }]) assert.throws(() => readSettings({ ...valid, ...invalid }));
  assert.throws(() => localAdminUrl(undefined));
  assert.throws(() => localAdminUrl('postgresql://external.example/postgres'));
  assert.equal(localAdminUrl('postgresql://127.0.0.1:55437/postgres').hostname, '127.0.0.1');
  const name = 'qaryati_perf_0123456789abcdef';
  assert.doesNotThrow(() => assertOwnedDatabase(`postgresql://127.0.0.1/${name}`, name));
  assert.throws(() => assertOwnedDatabase('postgresql://127.0.0.1/qaryati_db', 'qaryati_db'));
  assert.throws(() => assertOwnedDatabase('postgresql://127.0.0.1/qaryati_db', name));
});

test('k6 receives only explicitly allowed system environment, not secrets or remote outputs', () => {
  assert.deepEqual(k6Environment({ PATH: '/bin', DATABASE_URL: 'private', PERF_ADMIN_DATABASE_URL: 'private', K6_CLOUD_TOKEN: 'private', K6_OUT: 'cloud', HTTP_PROXY: 'external' }), { PATH: '/bin' });
});

test('summary preserves actual measurements and represents missing data as unmeasured', async () => {
  const { summarize } = await import('./read-config.mjs');
  const result = summarize({ metrics: {
    'read_duration_ms{endpoint:list}': { values: { avg: 12, 'p(95)': 20 } },
    'read_requests{endpoint:list}': { values: { count: 40, rate: 4 } },
    'read_errors{endpoint:list}': { values: { rate: 0 } },
  } });
  assert.deepEqual(result.endpoints.list, { avg_ms: 12, p95_ms: 20, requests: 40, requests_per_second: 4, error_rate: 0 });
  assert.equal(result.endpoints.geography.avg_ms, null);
  assert.equal(result.endpoints.geography.error_rate, null);
});

test('k6 script has valid ES module syntax without requiring a k6 installation', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(path.join(__dirname, 'read.k6.js')), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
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
