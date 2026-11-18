import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { Client } from 'pg';

const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
export const correctedVillageId = (id: number) => id >= 6 && id <= 34 ? id - 1 : id;
const oldIds = [1,2,3,4,...Array.from({length:29},(_,i)=>i+6)];
const newIds = Array.from({length:33},(_,i)=>i+1);
const expectedReferences = [
  'Agriculture.village_id','Facilities.village_id','Heritage_Items.village_id',
  'Historical_Events.village_id','Landmarks.village_id','Population_Records.village_id',
  'Village_Names.village_id','Village_Relations.related_village_id','Village_Relations.village_id'
].sort();
export interface ForeignKey { name: string; schema: string; table: string; columns: string[]; target_columns: string[]; update_action: string; validated: boolean; definition: string }
export interface DatabaseSnapshot { tables: Record<string, { rows: Record<string, unknown>[]; sha256: string }>; sequences: Record<string, { last_value: string; is_called: boolean }> }

export async function villageForeignKeys(db: Client): Promise<ForeignKey[]> {
  return (await db.query<ForeignKey>(`SELECT c.conname AS name,n.nspname AS schema,t.relname AS table,
    ARRAY(SELECT a.attname::text FROM unnest(c.conkey) WITH ORDINALITY k(attnum,ord)
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.attnum ORDER BY k.ord) AS columns,
    ARRAY(SELECT a.attname::text FROM unnest(c.confkey) WITH ORDINALITY k(attnum,ord)
      JOIN pg_attribute a ON a.attrelid=c.confrelid AND a.attnum=k.attnum ORDER BY k.ord) AS target_columns,
    c.confupdtype AS update_action,c.convalidated AS validated,pg_get_constraintdef(c.oid) AS definition
    FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
    WHERE c.contype='f' AND c.confrelid='public."Villages"'::regclass ORDER BY n.nspname,t.relname,c.conname`)).rows;
}
function checkForeignKeys(keys: ForeignKey[]) {
  assert.deepEqual(keys.map(k=>k.table+'.'+k.columns.join(',')).sort(),expectedReferences,'Unexpected Village foreign keys; review before renumbering');
  for (const k of keys) {
    assert.equal(k.schema,'public'); assert.equal(k.update_action,'c','Every reference must already use ON UPDATE CASCADE');
    assert.equal(k.validated,true); assert.deepEqual(k.target_columns,['id']);
  }
}
// Caller supplies a dedicated connection. This snapshot is read-only by nature;
// administrative operators additionally set default_transaction_read_only=on.
export async function villageDatabaseSnapshot(db: Client): Promise<DatabaseSnapshot> {
  const tables: DatabaseSnapshot['tables'] = {}, sequences: DatabaseSnapshot['sequences'] = {};
  for (const t of (await db.query<{schemaname:string;tablename:string}>("SELECT schemaname,tablename FROM pg_tables WHERE schemaname NOT LIKE 'pg_%' AND schemaname<>'information_schema' ORDER BY schemaname,tablename")).rows) {
    const rows = (await db.query(`SELECT to_jsonb(t) AS row FROM ${quote(t.schemaname)}.${quote(t.tablename)} t ORDER BY to_jsonb(t)::text`)).rows.map(r=>r.row);
    tables[t.schemaname+'.'+t.tablename] = {rows,sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex')};
  }
  for (const s of (await db.query<{schemaname:string;sequencename:string}>("SELECT schemaname,sequencename FROM pg_sequences WHERE schemaname NOT LIKE 'pg_%' ORDER BY schemaname,sequencename")).rows)
    sequences[s.schemaname+'.'+s.sequencename] = (await db.query(`SELECT last_value::text,is_called FROM ${quote(s.schemaname)}.${quote(s.sequencename)}`)).rows[0];
  return {tables,sequences};
}
export function verifyRenumberedData(before: DatabaseSnapshot, after: DatabaseSnapshot, keys: ForeignKey[]) {
  assert.deepEqual(Object.keys(after.tables),Object.keys(before.tables));
  for (const [name,table] of Object.entries(before.tables)) {
    const changedColumns = name==='public.Villages' ? ['id'] : keys.filter(k=>name===k.schema+'.'+k.table).flatMap(k=>k.columns);
    const expected = table.rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,changedColumns.includes(key) && typeof value==='number' ? correctedVillageId(value) : value])));
    const stable = (rows: Record<string,unknown>[]) => rows.map(r=>JSON.stringify(Object.fromEntries(Object.entries(r).sort(([a],[b])=>a.localeCompare(b))))).sort();
    assert.deepEqual(stable(after.tables[name].rows),stable(expected),'Unexpected data change in '+name);
  }
  assert.deepEqual(Object.keys(after.sequences),Object.keys(before.sequences));
  for (const [name,value] of Object.entries(before.sequences)) if(name!=='public.Villages_id_seq') assert.deepEqual(after.sequences[name],value,'Unrelated sequence changed');
  assert.deepEqual(after.sequences['public.Villages_id_seq'],{last_value:'34',is_called:false});
}

// One-time administrative correction. The operator must validate the LOCAL
// target and verify a NEW full backup before calling this function. Tests call
// it only on runner-owned disposable databases. This function owns BEGIN/COMMIT.
export async function renumberVillageIds(db: Client, backupSnapshot: DatabaseSnapshot) {
  await db.query('BEGIN');
  try {
    await db.query("SET LOCAL lock_timeout='3s'");
    await db.query("SET LOCAL statement_timeout='15s'");
    const keys = await villageForeignKeys(db); checkForeignKeys(keys);
    const tables = [...new Set(['Villages',...keys.map(k=>k.table)])].sort();
    await db.query('LOCK TABLE '+tables.map(t=>'public.'+quote(t)).join(',')+' IN ACCESS EXCLUSIVE MODE');
    assert.deepEqual(await villageForeignKeys(db),keys,'Foreign keys changed during inspection');
    const triggers = await db.query(`SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgrelid=ANY($1::regclass[])`,[tables.map(t=>'public.'+quote(t))]);
    assert.equal(triggers.rowCount,0,'Unexpected user trigger; review its side effects first');
    const before = await villageDatabaseSnapshot(db);
    assert.deepEqual(before,backupSnapshot,'Database changed after backup; stop');
    const ids = before.tables['public.Villages'].rows.map(r=>Number(r.id)).sort((a,b)=>a-b);
    if (JSON.stringify(ids)===JSON.stringify(newIds)) {
      assert.deepEqual(before.sequences['public.Villages_id_seq'],{last_value:'34',is_called:false});
      await db.query('COMMIT'); return {changed:0,foreignKeys:keys,before,after:before};
    }
    assert.deepEqual(ids,oldIds,'Expected only the reviewed 33 original IDs');
    const sequence = (await db.query("SELECT pg_get_serial_sequence('public.\"Villages\"','id') AS name")).rows[0].name;
    assert.equal(sequence,'public."Villages_id_seq"');
    const config = (await db.query("SELECT increment_by,cache_size FROM pg_sequences WHERE schemaname='public' AND sequencename='Villages_id_seq'")).rows[0];
    assert.equal(Number(config.increment_by),1); assert.equal(Number(config.cache_size),1);
    // A disjoint temporary key space avoids immediate PK/unique collisions.
    // Existing, validated CASCADE constraints move every dependent FK with it.
    assert.equal((await db.query('UPDATE public."Villages" SET id=-id WHERE id BETWEEN 6 AND 34')).rowCount,29);
    assert.equal((await db.query('UPDATE public."Villages" SET id=-id-1 WHERE id BETWEEN -34 AND -6')).rowCount,29);
    // Unlike setval, RESTART is transactional: a late failure rolls this back too.
    await db.query('ALTER SEQUENCE public."Villages_id_seq" RESTART WITH 34');
    const after = await villageDatabaseSnapshot(db);
    assert.deepEqual(after.tables['public.Villages'].rows.map(r=>Number(r.id)).sort((a,b)=>a-b),newIds);
    verifyRenumberedData(before,after,keys);
    for (const k of keys) {
      const missing = await db.query(`SELECT 1 FROM public.${quote(k.table)} d LEFT JOIN public."Villages" v ON v.id=d.${quote(k.columns[0])} WHERE d.${quote(k.columns[0])} IS NOT NULL AND v.id IS NULL LIMIT 1`);
      assert.equal(missing.rowCount,0,'Orphaned Village reference');
    }
    assert.equal((await db.query('SELECT 1 FROM public."Village_Relations" WHERE village_id=related_village_id')).rowCount,0);
    assert.equal((await db.query('SELECT 1 FROM public."Village_Relations" GROUP BY LEAST(village_id,related_village_id),GREATEST(village_id,related_village_id) HAVING count(*)>1')).rowCount,0);
    assert.deepEqual(await villageForeignKeys(db),keys,'Constraint definitions changed');
    await db.query('COMMIT');
    return {changed:29,foreignKeys:keys,before,after};
  } catch (error) { await db.query('ROLLBACK'); throw error; }
}
