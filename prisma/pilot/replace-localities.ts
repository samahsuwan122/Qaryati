import assert from 'node:assert/strict';
import type { Client } from 'pg';
import batch from '../data/west-bank-pilot-replacements.json';
import archive from '../../docs/data/west-bank-pilot-retired-identities-20261028.json';
import { enrichment, sourcePresentationNotes, planEnrichment, type EnrichmentState } from './geography-enrichment';
import { villageDatabaseSnapshot, villageForeignKeys, type DatabaseSnapshot } from './renumber-villages';

export const replacements = batch;
const q = (s: string) => '"' + s.replaceAll('"', '""') + '"';
const ids = batch.mapping.map(m => m.villageId);
const rows = (s: DatabaseSnapshot, table: string) => s.tables['public.' + table].rows;
const expectedReferences = ['Agriculture.village_id','Facilities.village_id','Heritage_Items.village_id','Historical_Events.village_id','Landmarks.village_id','Population_Records.village_id','Village_Names.village_id','Village_Relations.village_id','Village_Relations.related_village_id'].sort();
const value = (a: unknown) => a === null ? null : Number(a);

function expectedVillage(id: number) {
  const l = enrichment.localities.find(l => l.villageId === id)!;
  return { id, name_ar: l.name_ar, name_en: l.name_en, administrative_area_id: l.governorateId,
    latitude: l.coordinates.latitude, longitude: l.coordinates.longitude,
    ...Object.fromEntries(Object.entries(l.fields).map(([k,f]) => [k,f!.value])) };
}
function matchesNew(row: Record<string, unknown>, id: number) {
  return Object.entries(expectedVillage(id)).every(([k,v]) => ['latitude','longitude','land_area'].includes(k) ? value(row[k]) === v : row[k] === v);
}
export function planLocalityReplacement(s: DatabaseSnapshot) {
  const expectedTables=['Administrative_Areas','Agriculture','Audit_Logs','Facilities','Heritage_Items','Historical_Events','Landmarks','Population_Records','Roles','Sources','Users','Village_Names','Village_Relations','Villages'];
  // The isolated SQL-migration runner has no Prisma migration metadata table.
  if(s.tables['public._prisma_migrations'])expectedTables.push('_prisma_migrations');
  assert.deepEqual(Object.keys(s.tables).sort(),expectedTables.map(t=>'public.'+t).sort(),'Unexpected tables; review dependencies first');
  assert.equal(rows(s,'Administrative_Areas').length, 11);
  const villages = rows(s,'Villages');
  assert.deepEqual(villages.map(v=>v.id).sort((a,b)=>Number(a)-Number(b)), Array.from({length:33},(_,i)=>i+1));
  const statuses = batch.mapping.map(m => {
    const row = villages.find(v=>v.id===m.villageId)!;
    assert.equal(row.administrative_area_id,m.governorateId);
    if (matchesNew(row,m.villageId)) return 'new';
    assert.deepEqual(row, archive.records.find(r=>r.originalId===m.villageId)!.databaseRecord, 'Retired identity differs from archive; stop');
    return 'old';
  });
  assert(statuses.every(s=>s===statuses[0]), 'Mixed old/new identities; review before writing');
  for (const l of enrichment.localities.filter(l=>!ids.includes(l.villageId))) {
    const row = villages.find(v=>v.id===l.villageId)!;
    assert.equal(row.name_ar,l.name_ar); assert.equal(row.administrative_area_id,l.governorateId);
  }
  for (const a of rows(s,'Administrative_Areas')) assert.equal(villages.filter(v=>v.administrative_area_id===a.id).length,3);
  return {mode:'dry-run', writesApplied:false, replacements:statuses[0]==='old'?3:0, identities:batch.mapping, alreadyApplied:statuses[0]==='new'};
}

export async function inspectLocalityReplacement(db: Client) {
  const keys = await villageForeignKeys(db);
  assert.deepEqual(keys.map(k=>k.table+'.'+k.columns.join(',')).sort(), expectedReferences, 'Unexpected FK inventory');
  for (const k of keys) { assert.equal(k.schema,'public'); assert(k.validated); assert.deepEqual(k.target_columns,['id']); assert.match(k.definition,/ON DELETE RESTRICT$/); }
  const snapshot = await villageDatabaseSnapshot(db);
  const plan = planLocalityReplacement(snapshot);
  if (!plan.alreadyApplied) {
    for (const k of keys) assert.equal((await db.query(`SELECT count(*)::int AS n FROM ${q(k.schema)}.${q(k.table)} WHERE ${q(k.columns[0])}=ANY($1::int[])`,[ids])).rows[0].n,0,'Dependent records block ID reassignment');
    // Generic audit JSON/entity references have no Village FK. Refuse any audit
    // rows rather than risk reattributing historical events to a new identity.
    assert.equal(rows(snapshot,'Audit_Logs').length,0,'Audit history requires team review');
    for (const m of batch.mapping) assert(!rows(snapshot,'Villages').some(v=>v.id!==m.villageId&&(v.name_ar===m.name_ar||v.name_en===m.name_en)), 'Candidate identity already exists');
  }
  const triggers = await db.query("SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal");
  assert.equal(triggers.rowCount,0,'User triggers require review');
  assert.equal((await db.query("SELECT 1 FROM pg_views WHERE schemaname='public' UNION ALL SELECT 1 FROM pg_matviews WHERE schemaname='public'")).rowCount,0,'Views require dependency review');
  return {plan,keys,snapshot};
}

async function enrichmentPlan(db: Client) {
  const entries: [string,unknown][]=[];
  for(const [key,table] of [['areas','Administrative_Areas'],['villages','Villages'],['sources','Sources'],['relations','Village_Relations'],['names','Village_Names']])entries.push([key,(await db.query('SELECT * FROM public.'+q(table))).rows]);
  return planEnrichment(Object.fromEntries(entries) as unknown as EnrichmentState);
}

// Explicit IDs plus transactional RESTART avoid nextval gaps even on a late
// rollback. All affected tables are locked before this allocator is used.
async function allocator(db: Client, s: DatabaseSnapshot, table: string) {
  const seq='public.'+table+'_id_seq', old=s.sequences[seq]; assert(old);
  const config=(await db.query('SELECT increment_by,cache_size FROM pg_sequences WHERE schemaname=$1 AND sequencename=$2',['public',table+'_id_seq'])).rows[0];
  assert.equal(Number(config.increment_by),1); assert.equal(Number(config.cache_size),1);
  let next=Math.max(Number(old.last_value)+(old.is_called?1:0),...rows(s,table).map(r=>Number(r.id)+1));
  const initial=next;
  return {take:()=>next++,finish:async()=>{if(next!==initial)await db.query('ALTER SEQUENCE public.'+q(table+'_id_seq')+' RESTART WITH '+next);}};
}

export function verifyReplacementPreservation(before: DatabaseSnapshot, after: DatabaseSnapshot) {
  assert.deepEqual(Object.keys(after.tables),Object.keys(before.tables));
  for (const [name, table] of Object.entries(before.tables)) {
    if (name==='public.Villages') {
      assert.equal(after.tables[name].rows.length,33);
      for (const old of table.rows) {
        const current: Record<string, unknown>=after.tables[name].rows.find(r=>r.id===old.id)!;
        if(ids.includes(Number(old.id))) assert(matchesNew(current,Number(old.id)));
        else assert.deepEqual(current,old,'One of the other 30 villages changed');
      }
    } else if (['public.Sources','public.Village_Names','public.Village_Relations'].includes(name)) {
      for(const old of table.rows)assert.deepEqual(after.tables[name].rows.find(r=>r.id===old.id),old,'Existing source/name/relation changed');
    } else assert.deepEqual(after.tables[name],table,'Unrelated table changed: '+name);
  }
  for(const [name,seq] of Object.entries(before.sequences))if(!['Villages','Sources','Village_Names','Village_Relations'].some(t=>name==='public.'+t+'_id_seq'))assert.deepEqual(after.sequences[name],seq,'Unrelated sequence changed');
  assert.deepEqual(after.sequences['public.Villages_id_seq'],{last_value:'34',is_called:false});
  for(const field of ['elevation','land_area','name_origin'])assert(rows(after,'Villages').every(v=>v[field]!==null));
  const pairs=new Set<string>();
  for(const edge of rows(after,'Village_Relations')){assert.notEqual(edge.village_id,edge.related_village_id);const key=[edge.village_id,edge.related_village_id].sort().join(':');assert(!pairs.has(key));pairs.add(key);}
}

// One-time administrative operation; caller first validates the LOCAL target,
// verifies the fresh full dump/archive hashes and records user confirmation.
// This function owns a single atomic transaction; ordinary seeds never retire.
export async function replacePilotLocalities(db: Client, backupSnapshot: DatabaseSnapshot, approval: {externalReferencesAbsent:boolean; backupAndArchiveVerified:boolean}, beforeCommit?:()=>Promise<void>) {
  assert(approval.externalReferencesAbsent && approval.backupAndArchiveVerified,'Backup/archive and external-reference confirmation required');
  await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
  try {
    await db.query("SET LOCAL lock_timeout='5s'"); await db.query("SET LOCAL statement_timeout='30s'");
    const tables=Object.keys(backupSnapshot.tables).sort();
    await db.query('LOCK TABLE '+tables.map(t=>t.split('.').map(q).join('.')).join(',')+' IN ACCESS EXCLUSIVE MODE');
    const {plan,keys,snapshot:before}=await inspectLocalityReplacement(db);
    assert.deepEqual(before,backupSnapshot,'Database changed after backup');
    if(plan.alreadyApplied){await db.query('COMMIT');return {changed:0,before,after:before,keys};}
    assert.equal((await db.query('DELETE FROM public."Villages" WHERE id=ANY($1::int[])',[ids])).rowCount,3);
    for(const id of ids){const row=expectedVillage(id), columns=Object.keys(row);await db.query('INSERT INTO public."Villages" ('+columns.map(q).join(',')+',updated_at) VALUES ('+columns.map((_,i)=>'$'+(i+1)).join(',')+',CURRENT_TIMESTAMP)',Object.values(row));}
    const p=await enrichmentPlan(db);assert(p.report.canApply && p.updates.length===0,'New identities do not match current seed');
    assert(p.sourcePlans.every(s=>!s.notesToAppend),'Existing source edits require separate review');
    const alloc=await allocator(db,before,'Sources');const sourceIds=new Map<string,number>();
    for(const s of p.sourcePlans){if(s.existing){sourceIds.set(s.key,s.existing.id);continue;}
      const id=alloc.take();sourceIds.set(s.key,id);
      await db.query('INSERT INTO public."Sources" (id,title,publisher,source_url,publication_date,accessed_at,notes,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP)',[id,s.spec.title,s.spec.publisher,s.spec.url,s.spec.publicationDate??null,s.spec.accessedOn+'T00:00:00Z',sourcePresentationNotes(s.spec)]);
    }await alloc.finish();
    const relationIds=await allocator(db,before,'Village_Relations');
    for(const r of p.relationPlans)if(!r.existing)await db.query('INSERT INTO public."Village_Relations" (id,village_id,related_village_id,relation_type,notes,distance_km,updated_at) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP)',[relationIds.take(),r.a,r.b,r.spec.relation_type,r.spec.notes,r.spec.distance_km]);
    await relationIds.finish();
    const nameIds=await allocator(db,before,'Village_Names');
    for(const n of p.namePlans)if(!n.existing)await db.query('INSERT INTO public."Village_Names" (id,village_id,name,language,name_type,source_id,notes,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP)',[nameIds.take(),n.villageId,n.spec.name,n.spec.language,n.spec.name_type,sourceIds.get(n.spec.source),n.spec.notes]);
    await nameIds.finish();
    assert.equal((await db.query("SELECT pg_get_serial_sequence('public.\"Villages\"','id') AS name")).rows[0].name,'public."Villages_id_seq"');
    await db.query('ALTER SEQUENCE public."Villages_id_seq" RESTART WITH 34');
    const post=await enrichmentPlan(db);assert(post.report.canApply);assert.equal(post.report.preservedDifferences.length,0);
    for(const [key,n] of Object.entries(post.report.proposed))if(key!=='sourcesToReuse')assert.equal(n,0,'Seed not idempotent: '+key);
    const after=await villageDatabaseSnapshot(db);verifyReplacementPreservation(before,after);
    assert.equal(rows(after,'Sources').length,rows(before,'Sources').length+p.report.proposed.sourcesToInsert);
    assert.equal(rows(after,'Village_Names').length,rows(before,'Village_Names').length+p.report.proposed.alternativeNamesToInsert);
    assert.equal(rows(after,'Village_Relations').length,rows(before,'Village_Relations').length+p.report.proposed.relationshipsToInsert);
    assert.deepEqual(await villageForeignKeys(db),keys);
    for(const k of keys)assert.equal((await db.query(`SELECT 1 FROM public.${q(k.table)} child LEFT JOIN public."Villages" v ON child.${q(k.columns[0])}=v.id WHERE child.${q(k.columns[0])} IS NOT NULL AND v.id IS NULL`)).rowCount,0);
    assert((await inspectLocalityReplacement(db)).plan.alreadyApplied);
    if(beforeCommit)await beforeCommit();
    await db.query('COMMIT');return {changed:3,before,after,keys,postSeedDryRun:post.report};
  }catch(error){await db.query('ROLLBACK');throw error;}
}
