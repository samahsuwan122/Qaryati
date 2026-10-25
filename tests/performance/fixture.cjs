const { Client } = require('pg');
const { readFileSync } = require('node:fs');
const path = require('node:path');

function assertOwnedDatabase(url, ownedName) {
  if (!/^qaryati_perf_[a-f0-9]{16}$/.test(ownedName) || new URL(url).pathname !== `/${ownedName}`) {
    throw new Error('Refusing to seed/drop a database not created by this benchmark invocation.');
  }
}

async function seedFixture(url, ownedName) {
  assertOwnedDatabase(url, ownedName);
  const db = new Client({ connectionString: url, connectionTimeoutMillis: 5000, statement_timeout: 15000 });
  await db.connect();
  try {
    await db.query(readFileSync(path.resolve(__dirname, '../../prisma/migrations/20261024214005_init_qaryati/migration.sql'), 'utf8'));
    await db.query('BEGIN');
    const areas = await db.query(`INSERT INTO "Administrative_Areas" (name_ar, name_en, area_type, updated_at)
      SELECT 'منطقة اختبار ' || n, 'Synthetic Area ' || n, 'governorate', NOW() FROM generate_series(1,4) n RETURNING id`);
    const villages = await db.query(`INSERT INTO "Villages" (name_ar, name_en, administrative_area_id, updated_at)
      SELECT 'قرية اختبار ' || n, 'Synthetic Village ' || lpad(n::text,4,'0'), ($1::int[])[1+((n-1)%4)], NOW()
      FROM generate_series(1,1000) n RETURNING id`, [areas.rows.map(row => row.id)]);
    await db.query(`INSERT INTO "Village_Names" (village_id, name, language, name_type, notes, updated_at)
      SELECT v.id, 'Synthetic Alias ' || v.id || '-' || n, 'en', 'Alternative', 'Synthetic benchmark fixture only', NOW()
      FROM "Villages" v CROSS JOIN generate_series(1,2) n`);
    await db.query(`INSERT INTO "Village_Relations" (village_id, related_village_id, relation_type, notes, updated_at)
      SELECT id, next_id, 'benchmark_fixture', 'Synthetic chain; no real geography assertion', NOW()
      FROM (SELECT id, lead(id) OVER (ORDER BY id) next_id FROM "Villages") pairs WHERE next_id IS NOT NULL`);
    await db.query('COMMIT');
    for (const table of ['Villages', 'Village_Names', 'Village_Relations', 'Administrative_Areas']) await db.query(`ANALYZE "${table}"`);
    const ids = villages.rows.map(row => row.id).sort((a,b) => a-b);
    const statements = {
      list: { sql: 'SELECT * FROM "Villages" ORDER BY id ASC LIMIT 10 OFFSET 0', params: [] },
      search: { sql: 'SELECT * FROM "Villages" WHERE name_ar ILIKE $1 OR name_en ILIKE $1 ORDER BY name_en ASC, id ASC LIMIT 10', params: ['%Synthetic Village 00%'] },
      search_count: { sql: 'SELECT count(*) FROM "Villages" WHERE name_ar ILIKE $1 OR name_en ILIKE $1', params: ['%Synthetic Village 00%'] },
      detail: { sql: 'SELECT * FROM "Villages" WHERE id=$1', params: [ids[0]] },
      geography_names: { sql: 'SELECT * FROM "Village_Names" WHERE village_id=$1 ORDER BY id', params: [ids[0]] },
      geography_relations: { sql: 'SELECT * FROM "Village_Relations" WHERE village_id=$1 OR related_village_id=$1', params: [ids[0]] },
    };
    const plans = {};
    for (const [name, statement] of Object.entries(statements)) {
      plans[name] = { ...statement, plan: (await db.query(`EXPLAIN (FORMAT JSON) ${statement.sql}`, statement.params)).rows[0]['QUERY PLAN'] };
    }
    const indexes = (await db.query(`SELECT tablename, indexname, indexdef FROM pg_indexes
      WHERE schemaname='public' AND tablename IN ('Villages','Village_Names','Village_Relations','Administrative_Areas') ORDER BY tablename,indexname`)).rows;
    return { ids, counts: { areas: 4, villages: 1000, names: 2000, relations: 999 }, postgresVersion: (await db.query('SHOW server_version')).rows[0].server_version, plans, indexes };
  } finally { await db.end(); }
}

module.exports = { assertOwnedDatabase, seedFixture };
