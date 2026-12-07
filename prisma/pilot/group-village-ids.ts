import assert from 'node:assert/strict';
import type { Client } from 'pg';
import historical from '../../docs/data/village-governorate-id-order.json';
import { villageDatabaseSnapshot, villageForeignKeys, type DatabaseSnapshot, type ForeignKey } from './renumber-villages';

// This one-time historical correction must never reinterpret its old identities
// using a later pilot revision that explicitly reassigned some of the IDs.
export const villageIdOrder = historical.mapping;
const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
const references = ['Agriculture.village_id','Facilities.village_id','Heritage_Items.village_id',
  'Historical_Events.village_id','Landmarks.village_id','Population_Records.village_id',
  'Village_Names.village_id','Village_Relations.related_village_id','Village_Relations.village_id'].sort();
const stable = (rows: Record<string, unknown>[]) => rows.map(r => JSON.stringify(Object.fromEntries(Object.entries(r).sort(([a],[b])=>a.localeCompare(b))))).sort();

export function verifyGroupedVillageData(before: DatabaseSnapshot, after: DatabaseSnapshot, keys: ForeignKey[]) {
  const moved = new Map(villageIdOrder.map(r=>[r.previousId,r.villageId]));
  assert.deepEqual(Object.keys(after.tables),Object.keys(before.tables));
  for(const [name,table] of Object.entries(before.tables)) {
    const columns = name==='public.Villages' ? ['id'] : keys.filter(k=>name===k.schema+'.'+k.table).flatMap(k=>k.columns);
    const expected=table.rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>
      [key,columns.includes(key)&&typeof value==='number' ? moved.get(value)??value : value])));
    assert.deepEqual(stable(after.tables[name].rows),stable(expected),'Unexpected data change: '+name);
  }
  assert.deepEqual(Object.keys(after.sequences),Object.keys(before.sequences));
  for(const [name,value] of Object.entries(before.sequences)) if(name!=='public.Villages_id_seq') assert.deepEqual(after.sequences[name],value);
  assert.deepEqual(after.sequences['public.Villages_id_seq'],{last_value:'34',is_called:false});
}

// Operator must validate the explicit local target and a fresh full backup.
// Owns one transaction; disposable integration databases exercise rollback too.
export async function groupVillageIds(db: Client, backupSnapshot: DatabaseSnapshot) {
  assert.equal(villageIdOrder.length,33);
  for(const field of ['previousId','villageId'] as const) assert.deepEqual(villageIdOrder.map(r=>r[field]).sort((a,b)=>a-b),Array.from({length:33},(_,i)=>i+1));
  await db.query('BEGIN');
  try {
    await db.query("SET LOCAL lock_timeout='3s'");
    await db.query("SET LOCAL statement_timeout='15s'");
    const keys=await villageForeignKeys(db);
    assert.deepEqual(keys.map(k=>k.table+'.'+k.columns.join(',')).sort(),references,'Unexpected foreign keys');
    for(const k of keys) { assert.equal(k.schema,'public');assert.equal(k.validated,true);assert.equal(k.update_action,'c');assert.deepEqual(k.target_columns,['id']); }
    // Lock the snapshot tables too, so concurrent writers cannot invalidate the
    // all-table comparison while this short administrative transaction runs.
    const tables=Object.keys(backupSnapshot.tables).sort().map(n=>n.split('.').map(quote).join('.'));
    await db.query('LOCK TABLE '+tables.join(',')+' IN ACCESS EXCLUSIVE MODE');
    assert.deepEqual(await villageForeignKeys(db),keys);
    const triggers=await db.query('SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgrelid=ANY($1::regclass[])',[tables]);
    assert.equal(triggers.rowCount,0,'Review user trigger effects first');
    const before=await villageDatabaseSnapshot(db);
    assert.deepEqual(before,backupSnapshot,'Database changed after backup');
    const rows=before.tables['public.Villages'].rows;
    assert.equal(rows.length,33);
    const matches=(field:'previousId'|'villageId')=>villageIdOrder.every(r=>{
      const v=rows.find(v=>v.id===r[field]);
      return v?.name_ar===r.name_ar&&v.name_en===r.storedNameEn&&v.administrative_area_id===r.governorateId;
    });
    const complete=matches('villageId');
    assert.ok(complete||matches('previousId'),'Unreviewed village identity/order');
    assert.equal((await db.query("SELECT pg_get_serial_sequence('public.\"Villages\"','id') AS name")).rows[0].name,'public."Villages_id_seq"');
    const config=(await db.query("SELECT increment_by,cache_size FROM pg_sequences WHERE schemaname='public' AND sequencename='Villages_id_seq'")).rows[0];
    assert.equal(Number(config.increment_by),1);assert.equal(Number(config.cache_size),1);
    if(complete) {
      assert.deepEqual(before.sequences['public.Villages_id_seq'],{last_value:'34',is_called:false});
      await db.query('COMMIT');return {changed:0,foreignKeys:keys,before,after:before};
    }
    const changes=villageIdOrder.filter(r=>r.previousId!==r.villageId);
    // Negative keys are disjoint from all 33 reviewed positive IDs. Both passes
    // cascade through the existing FKs, including both neighbor endpoints.
    for(const r of changes) assert.equal((await db.query('UPDATE public."Villages" SET id=$1 WHERE id=$2',[-r.previousId,r.previousId])).rowCount,1);
    for(const r of changes) assert.equal((await db.query('UPDATE public."Villages" SET id=$1 WHERE id=$2',[r.villageId,-r.previousId])).rowCount,1);
    // RESTART rolls back with the transaction; setval would not.
    await db.query('ALTER SEQUENCE public."Villages_id_seq" RESTART WITH 34');
    const after=await villageDatabaseSnapshot(db);
    verifyGroupedVillageData(before,after,keys);
    for(const r of villageIdOrder) assert.equal(after.tables['public.Villages'].rows.find(v=>v.id===r.villageId)?.name_ar,r.name_ar);
    for(const k of keys) assert.equal((await db.query(`SELECT 1 FROM public.${quote(k.table)} d LEFT JOIN public."Villages" v ON v.id=d.${quote(k.columns[0])} WHERE d.${quote(k.columns[0])} IS NOT NULL AND v.id IS NULL LIMIT 1`)).rowCount,0);
    assert.equal((await db.query('SELECT 1 FROM public."Village_Relations" WHERE village_id=related_village_id')).rowCount,0);
    assert.equal((await db.query('SELECT 1 FROM public."Village_Relations" GROUP BY LEAST(village_id,related_village_id),GREATEST(village_id,related_village_id) HAVING count(*)>1')).rowCount,0);
    assert.deepEqual(await villageForeignKeys(db),keys);
    await db.query('COMMIT');
    return {changed:changes.length,foreignKeys:keys,before,after};
  }catch(error){await db.query('ROLLBACK');throw error;}
}
