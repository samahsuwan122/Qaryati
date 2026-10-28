import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import batch from '../../prisma/data/west-bank-pilot-replacements.json';
import research from '../../docs/data/west-bank-replacement-alternatives.json';
import retired from '../../docs/data/west-bank-pilot-retired-identities-20261028.json';
import currentMapping from '../../prisma/data/west-bank-village-id-order.json';
import source58Review from '../../docs/data/source58-verification-20261028.json';
import { enrichment, validateEnrichmentManifest, planEnrichment, type EnrichmentState } from '../../prisma/pilot/geography-enrichment';
import { planLocalityReplacement } from '../../prisma/pilot/replace-localities';
import { replacementFixture } from '../helpers/replacement-fixture';

test('replacement identities match approved evidence, archive hash and complete scoped values',()=>{
  validateEnrichmentManifest();
  assert.equal(createHash('sha256').update(readFileSync(batch.archive)).digest('hex'),batch.archiveSha256);
  assert.deepEqual(batch.mapping.map(m=>m.villageId),[15,31,32]);
  for(const m of batch.mapping){
    const old=retired.records.find(r=>r.originalId===m.villageId)!;
    assert.equal(m.retiredPcbsCode,old.pilotRecord.pcbsCode);assert.equal(m.retiredNameAr,old.pilotRecord.name_ar);assert.notEqual(m.retiredPcbsCode,m.pcbsCode);
    assert.equal(currentMapping.localities.find(l=>l.villageId===m.villageId)!.previousId,null,'New identity must not inherit the retired locality historical ID');
    const c=research.recommendedCandidates.find(c=>c.pcbsCode===m.pcbsCode)!;
    const l=enrichment.localities.find(l=>l.villageId===m.villageId)!;
    assert.equal(l.pcbsCode,c.pcbsCode);assert.equal(l.name_ar,c.fields.name_ar.value);assert.equal(l.name_en,c.fields.name_en.value);assert.equal(l.governorateId,c.governorateId);
    for(const field of ['description','name_origin','elevation','land_area','local_administration'] as const)assert.equal(l.fields[field]!.value,c.fields[field].value);
    assert.equal(l.coordinates.latitude,c.fields.coordinates.value.latitude);assert.equal(l.coordinates.longitude,c.fields.coordinates.value.longitude);
    assert.equal(l.coordinates.referenceId,String(c.fields.coordinates.nodeId));
    assert.equal(l.fields.land_area!.area!.measurementYear,null);assert.equal(l.fields.land_area!.area!.scope,'single_locality');
    assert.equal(l.fields.name_origin!.originEvidence!.category,c.fields.name_origin.evidenceClass);
  }
  assert.equal(enrichment.localities.filter(l=>l.fields.land_area&&l.fields.elevation&&l.fields.name_origin).length,33);
});
test('replacement dry plan is pure and rejects partial, modified or wrong-governorate identities',()=>{
  const s=replacementFixture(), before=structuredClone(s);
  const original58=retired.sourceDatabaseRecords.find(r=>r.id===source58Review.sourceId)!;
  assert.equal(original58.source_url,source58Review.original.source_url,'Historical evidence must remain unchanged');
  for(const original of retired.sourceDatabaseRecords){
    const expected=original.id===source58Review.sourceId?{...original,...source58Review.changes}:original;
    assert.deepEqual(s.tables['public.Sources'].rows.find(r=>r.id===original.id),expected);
  }
  const sourcePlan=planEnrichment({
    areas:s.tables['public.Administrative_Areas'].rows,
    villages:s.tables['public.Villages'].rows,
    sources:s.tables['public.Sources'].rows,
    relations:s.tables['public.Village_Relations'].rows,
    names:s.tables['public.Village_Names'].rows
  } as unknown as EnrichmentState);
  assert.equal(sourcePlan.sourcePlans.find(p=>p.key==='palquraOrigin19')!.existing?.id,58);
  assert.equal(sourcePlan.report.proposed.sourcesToInsert,Object.keys(enrichment.sources).length-retired.sourceDatabaseRecords.length);
  assert.equal(planLocalityReplacement(s).replacements,3);assert.deepEqual(s,before);
  for(const mutate of [
    (s:ReturnType<typeof replacementFixture>)=>{s.tables['public.Villages'].rows.find(r=>r.id===15)!.elevation=999;},
    (s:ReturnType<typeof replacementFixture>)=>{s.tables['public.Villages'].rows.find(r=>r.id===31)!.name_ar='Different identity';},
    (s:ReturnType<typeof replacementFixture>)=>{s.tables['public.Villages'].rows.find(r=>r.id===32)!.administrative_area_id=5;},
    (s:ReturnType<typeof replacementFixture>)=>{s.tables['public.Villages'].rows.pop();},
    (s:ReturnType<typeof replacementFixture>)=>{s.tables['public.Unreviewed']={rows:[],sha256:''};},
  ]){const state=replacementFixture();mutate(state);assert.throws(()=>planLocalityReplacement(state));}
});
