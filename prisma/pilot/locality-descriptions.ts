import assert from 'node:assert/strict';
import type { Client } from 'pg';
import batch from '../data/west-bank-locality-descriptions.json';
import { dataset } from './west-bank';
import { villageDatabaseSnapshot, type DatabaseSnapshot } from './renumber-villages';

export const descriptionRevisions = batch.revisions;
export function validateDescriptionRevision() {
  assert.equal(descriptionRevisions.length,33);
  assert.deepEqual(descriptionRevisions.map(r=>r.villageId).sort((a,b)=>a-b),Array.from({length:33},(_,i)=>i+1));
  assert.equal(new Set(descriptionRevisions.map(r=>r.pcbsCode)).size,33);
  for(const r of descriptionRevisions) {
    const identity=dataset.localities.find(l=>l.pcbsCode===r.pcbsCode);
    assert.ok(identity);assert.equal(r.name_ar,identity.name_ar);
    assert.equal(r.governorate_ar,dataset.governorates.find(g=>g.key===identity.governorate)!.name_ar);
    const words=r.after.trim().split(/\s+/).length;
    assert.ok(words>=10 && words<=25);assert.equal(words,r.wordCount);
    assert.ok(r.after.includes(r.name_ar)&&r.after.includes(r.governorate_ar));
    assert.ok(!/بحسب|وفق|يذكر|تشير|أريج|المصدر|PCBS|[0-9;؛\r\n]/i.test(r.after));
    assert.ok(r.after.endsWith('.')&&r.after.split('.').length===2);
    assert.ok(r.evidence.length>=2&&r.evidence.every(e=>/^https?:\/\//.test(e.url)&&e.locator));
    if(r.direction===null)assert.equal(r.referenceCity,null);
  }
}

// Explicitly authorized description revision, separate from the null-only
// enrichment seed. Caller validates local target and a fresh full backup first.
// This function owns its transaction and never executes the old text as SQL.
export async function rewriteDescriptions(db: Client, backupSnapshot: DatabaseSnapshot) {
  validateDescriptionRevision();
  await db.query('BEGIN');
  try {
    await db.query("SET LOCAL lock_timeout='3s'");
    await db.query("SET LOCAL statement_timeout='15s'");
    await db.query('LOCK TABLE public."Villages" IN ACCESS EXCLUSIVE MODE');
    const before=await villageDatabaseSnapshot(db);
    assert.deepEqual(before,backupSnapshot,'Database changed since backup; stop');
    const rows=before.tables['public.Villages'].rows;
    assert.equal(rows.length,33);
    let changed=0;
    const comparison=[];
    for(const r of descriptionRevisions) {
      const row=rows.find(v=>v.id===r.villageId);
      assert.ok(row);assert.equal(row.name_ar,r.name_ar);assert.equal(row.administrative_area_id,r.governorateId);
      assert.ok(row.description===r.before||row.description===r.after,'Unreviewed description conflict');
      comparison.push({id:r.villageId,name_ar:r.name_ar,before:row.description,after:r.after});
      if(row.description!==r.after) {
        const update=await db.query('UPDATE public."Villages" SET description=$1 WHERE id=$2 AND description IS NOT DISTINCT FROM $3',[r.after,r.villageId,row.description]);
        assert.equal(update.rowCount,1);changed++;
      }
    }
    const after=await villageDatabaseSnapshot(db);
    assert.deepEqual(Object.keys(after.tables),Object.keys(before.tables));
    for(const [name,table] of Object.entries(before.tables)) {
      if(name==='public.Villages') {
        assert.equal(after.tables[name].rows.length,33);
        for(const row of table.rows)assert.deepEqual(after.tables[name].rows.find(v=>v.id===row.id),{...row,description:descriptionRevisions.find(r=>r.villageId===row.id)!.after},'Only description may change');
      }else assert.deepEqual(after.tables[name],table,'Unrelated table changed');
    }
    assert.deepEqual(after.sequences,before.sequences,'A description edit must not allocate IDs');
    await db.query('COMMIT');return {changed,comparison,before,after};
  }catch(error){await db.query('ROLLBACK');throw error;}
}
