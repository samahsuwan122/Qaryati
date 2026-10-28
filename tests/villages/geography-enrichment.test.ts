import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '../../src/generated/prisma/client';
import evidence from '../../docs/data/west-bank-geography-coordinate-evidence.json';
import altitudeAudit from '../../docs/data/west-bank-geography-elevation-audit.json';
import { dataset } from '../../prisma/pilot/west-bank';
import { enrichment, originSourceAppendix, planEnrichment, sourceKey, validateEnrichmentManifest, validateEnrichmentTarget } from '../../prisma/pilot/geography-enrichment';
import { enrichmentFixture } from '../helpers/enrichment-fixture';
import villageOrder from '../../prisma/data/west-bank-village-id-order.json';
import approved from '../../docs/data/west-bank-missing-geography-research.json';
import landAreas from '../../docs/data/west-bank-land-area-research.json';
import publishedOrigins from '../../docs/data/west-bank-name-origin-published.json';
import source58Review from '../../docs/data/source58-verification-20261028.json';
import finalNames from '../../docs/data/west-bank-final-village-names-evidence.json';
import numericCompletion from '../../docs/data/west-bank-numeric-completion-research.json';
import finalAreas from '../../docs/data/west-bank-final-two-land-areas-evidence.json';
import retired from '../../docs/data/west-bank-pilot-retired-identities-20261028.json';
const historicalLocality=(id:number,code:string)=>enrichment.localities.find(l=>l.villageId===id&&l.pcbsCode===code)??retired.records.find(r=>r.originalId===id&&r.enrichmentRecord.pcbsCode===code)!.enrichmentRecord as unknown as typeof enrichment.localities[number];
const historicalLocalities=enrichment.localities.filter(l=>![15,31,32].includes(l.villageId)).concat(retired.records.map(r=>r.enrichmentRecord as unknown as typeof enrichment.localities[number]));

test('enrichment maps exactly the 33 PCBS identities and three per governorate', () => {
  validateEnrichmentManifest();
  assert.deepEqual(enrichment.localities.map(l => l.pcbsCode).sort(), dataset.localities.map(l => l.pcbsCode).sort());
  assert.equal(new Set(enrichment.localities.map(l => l.villageId)).size, 33);
  assert.deepEqual(enrichment.localities.map(l => l.villageId).sort((a,b)=>a-b),Array.from({length:33},(_,i)=>i+1), 'Reviewed mapping uses the corrected real IDs');
  for(const r of villageOrder.localities) {
    const actual=enrichment.localities.find(l=>l.pcbsCode===r.pcbsCode)!;
    assert.equal(actual.villageId,r.villageId);assert.equal(actual.governorateId,r.governorateId);
    assert.equal(actual.name_ar,r.name_ar);
  }
  for (const g of dataset.governorates) {
    const selected = enrichment.localities.filter(l => l.pcbsCode.startsWith(g.key));
    assert.equal(selected.length, 3);
    assert.equal(new Set(selected.map(l => l.governorateId)).size, 1);
    const ids=selected.map(l=>l.villageId).sort((a,b)=>a-b);
    assert.deepEqual(ids,[ids[0],ids[0]+1,ids[0]+2]);
  }
  const manifest = structuredClone(enrichment);
  manifest.localities[0].pcbsCode = manifest.localities[1].pcbsCode;
  assert.throws(() => validateEnrichmentManifest(manifest), /Duplicate/);
});

test('all coordinates reproduce source points rounded to six decimals, never roads or landmarks', () => {
  assert.equal(evidence.points.length, 33);
  assert.equal(evidence.points.filter(p => p.provider === 'OSM').length, 30);
  assert.equal(evidence.points.filter(p => p.provider === 'GeoNames').length, 3);
  for (const l of historicalLocalities) {
    const p = evidence.points.find(p => p.pcbsCode === l.pcbsCode)!;
    // Decimal rounding avoids binary floating-point ambiguity at a 7th-digit 5.
    assert.equal(l.coordinates.latitude, new Prisma.Decimal(String(p.latitude)).toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP).toNumber());
    assert.equal(l.coordinates.longitude, new Prisma.Decimal(String(p.longitude)).toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP).toNumber());
    assert.equal(l.coordinates.referenceId, String(p.id));
    assert.equal(l.coordinates.featureType, p.feature);
    assert.match(l.coordinates.pointKind, /^approximate /);
  }
  assert.deepEqual(evidence.points.filter(p => p.provider === 'GeoNames').map(p => String(p.id)).sort(), ['283609','7890813','7890843']);
  for (const change of [
    { latitude: 35.1, longitude: 32.1 }, { latitude: Number.NaN }, { longitude: 180 },
    { crs: 'EPSG:3857' }, { latitude: 32.1234567 }, { featureType: 'highway/road' }
  ]) {
    const m = structuredClone(enrichment); Object.assign(m.localities[0].coordinates, change);
    assert.throws(() => validateEnrichmentManifest(m), /coordinate|precision/i);
  }
});

test('manifest requires traceable facts and withholds unverified names, land totals and distances', () => {
  const m = structuredClone(enrichment);
  m.localities[0].fields.description!.source = 'imaginary';
  assert.throws(() => validateEnrichmentManifest(m), /Unknown evidence/);
  const name = structuredClone(enrichment); name.localities[0].alternativeNames.push({ name: 'unverified', language: 'en', name_type: 'transliteration', source: 'pcbs', locator: '', notes: 'Missing evidence locator' });
  assert.throws(() => validateEnrichmentManifest(name), /Invalid alternative name/);
  const pair = structuredClone(enrichment); pair.relations.push({ ...pair.relations[0], from: pair.relations[0].to, to: pair.relations[0].from });
  assert.throws(() => validateEnrichmentManifest(pair), /relationship/);
  const outside = structuredClone(enrichment); outside.relations[0].to = '999999';
  assert.throws(() => validateEnrichmentManifest(outside), /relationship/);
  const source = structuredClone(enrichment); source.sources.bad = { ...source.sources.osm, url: 'https://user:secret@example.org/document' };
  assert.throws(() => validateEnrichmentManifest(source), /source URL/);
  const date = structuredClone(enrichment); date.sources.labad.publicationDate = '2009-02-30';
  assert.throws(() => validateEnrichmentManifest(date), /source metadata/);
});

test('reported elevations follow visually inspected PDF numerals, not corrupted extracted glyphs', () => {
  assert.equal(altitudeAudit.records.length, 26);
  assert.equal(new Set(altitudeAudit.records.map(r => r.pcbsCode)).size, 26);
  for (const row of altitudeAudit.records) {
    const fact = historicalLocalities.find(l => l.pcbsCode === row.pcbsCode)!.fields.elevation;
    if (['201020','402020'].includes(row.pcbsCode)) {
      assert.equal(fact?.value,row.pcbsCode==='201020'?420:829,'Later locality-specific primary evidence supersedes historical withholding');
      assert.equal(fact?.source,row.pcbsCode==='201020'?'numericImmatinRiwaq':'numericBeitSurikArabic');
    } else if (row.pcbsCode === '502765') {
      assert.equal(fact?.value, 450, 'Later PCBS locality-specific evidence supersedes the withheld four-locality average');
      assert.equal(fact?.source, 'pcbsHebron');
    } else assert.equal(fact?.value ?? null, row.visuallyAcceptedSignedMeters);
    assert.equal(enrichment.sources[row.source].sha256, row.sourceSha256);
  }
  assert.equal(enrichment.localities.find(l => l.pcbsCode === '301760')!.fields.elevation!.value, 350);
  assert.equal(enrichment.localities.find(l => l.pcbsCode === '301850')!.fields.elevation!.value, 285);
  assert.equal(altitudeAudit.records.filter(r => r.visuallyAcceptedSignedMeters === null).length, 3);
});

test('target accepts only the explicit local development identity and rejects overrides/production', () => {
  const good = 'postgresql://safe:test@127.0.0.1:5433/qaryati_db';
  assert.equal(validateEnrichmentTarget(good, 'development'), good);
  assert.equal(validateEnrichmentTarget(good + '?schema=public', 'test'), good);
  assert.throws(() => validateEnrichmentTarget(good, 'production'), /Production/);
  for (const url of [undefined, 'bad', good.replace('127.0.0.1','localhost'), good.replace('127.0.0.1','10.0.0.1'), good.replace('5433','5432'), good.replace('qaryati_db','postgres'), good+'?host=remote', good+'?options=-csearch_path=private', good+'#fragment', good+'?schema=public&schema=public']) {
    assert.throws(() => validateEnrichmentTarget(url, 'test'));
  }
});

test('dry plan is pure, preserves existing descriptions and proposes only missing fields', () => {
  const state = enrichmentFixture(), before = JSON.stringify(state);
  const plan = planEnrichment(state);
  assert.equal(JSON.stringify(state), before);
  assert.equal(plan.report.canApply, true);
  assert.equal(plan.report.proposed.villageUpdates, 33);
  assert.equal(plan.report.proposed.coordinatePairs, 33);
  assert.equal(plan.report.proposed.descriptions, 32);
  assert.equal(plan.report.proposed.nameOrigins, 33);
  assert.equal(plan.report.excludedResearch.nameOrigins, 0);
  assert.equal(plan.report.remainingNulls.name_origin.length, 0);
  assert.equal(plan.report.proposed.elevations, 33);
  assert.equal(plan.report.proposed.localAdministrations, 33);
  assert.equal(plan.report.proposed.sourcesToInsert, 92);
  assert.equal(plan.report.proposed.sourceNotesToAppend, 0);
  assert.equal(plan.report.proposed.relationshipsToInsert, 13);
  assert.equal(plan.report.proposed.alternativeNamesToInsert, 6);
  assert.equal(plan.report.proposed.landAreas, 33);
  assert.equal(plan.report.remainingNulls.land_area.length, 0);
  assert.equal(plan.report.preservedDifferences.length, 1);
  assert.equal(plan.updates.find(u => u.villageId === 1)!.changes.description, undefined);
});

test('published traditions match current identities, preserve Artas and the historical review, and retain Qalqas origin unknown', () => {
  assert.equal(publishedOrigins.localities.length, 33);
  assert.equal(historicalLocalities.flatMap(l => l.archivedNameOriginResearch ?? []).length, 22);
  assert.deepEqual(enrichment.localities.filter(l => !l.fields.name_origin).map(l => l.villageId), []);
  assert.equal(enrichment.localities.find(l=>l.villageId===29)!.fields.name_origin!.value, 'اسمها مشتق من «هورتوس» اللاتينية، ومعناها الحديقة.');
  for (const row of publishedOrigins.localities) {
    const l = historicalLocality(row.villageId,row.pcbsCode);
    assert.equal(l.pcbsCode,row.pcbsCode); assert.equal(l.name_ar,row.name_ar);
    if (row.villageId===33) {assert.equal(row.name_origin,null,'Earlier review preserved');continue;}
    if ([14,32].includes(row.villageId)) {
      assert.equal(row.name_origin,null,'Historical review is preserved');
      assert.equal(l.fields.name_origin!.value,finalNames.localities.find(n=>n.villageId===row.villageId)!.name_origin);
      continue;
    }
    const f = l.fields.name_origin;
    assert.equal(f?.value ?? null,row.name_origin);
    if (!f) { assert.equal(row.category,'D'); assert.ok(row.limitation); continue; }
    assert.equal(f.originEvidence!.category,row.category);
    assert.deepEqual(row.evidence.map(e=>e.sourceKey),[f.source,...(f.supportingSources??[])]);
    if (row.villageId!==29) {
      assert.ok(String(f.value).split(/\s+/).length>=10 && String(f.value).split(/\s+/).length<=30);
      assert.match(String(f.value),/رواية|روايات|روايتان|يُرجّح|يُقال|تفسيرات|يُفسَّر|تُفسَّر|يُربط|تُروى|تُربط/);
    }
    for (const e of row.evidence) {
      if(e.sourceKey==='palquraOrigin19'){
        assert.equal(e.url,source58Review.original.source_url,'Historical research URL stays archived');
        assert.equal(enrichment.sources[e.sourceKey].url,source58Review.expected.source_url);
      }else assert.equal(enrichment.sources[e.sourceKey].url,e.url);
      assert.ok(originSourceAppendix(([15,31,32].includes(row.villageId)?retired.sourceSpecifications as unknown as typeof enrichment.sources:enrichment.sources)[e.sourceKey]).includes('PCBS '+l.pcbsCode));
    }
  }
  for (const change of [
    (m:typeof enrichment)=>{delete m.localities.find(l=>l.villageId===1)!.fields.name_origin!.originEvidence;},
    (m:typeof enrichment)=>{m.sources['arij-151090'].nameOriginCitations![0].pcbsCode='999999';},
    (m:typeof enrichment)=>{m.sources['arij-151090'].nameOriginCitations!.push({...m.sources['arij-151090'].nameOriginCitations![0]});},
    (m:typeof enrichment)=>{m.sources['arij-151090'].nameOriginCitations![0].value='unsupported';}
  ]) {const m=structuredClone(enrichment);change(m);assert.throws(()=>validateEnrichmentManifest(m),/origin|citation/i);}
  const unsafe = structuredClone(enrichment), row = unsafe.localities.find(l=>l.villageId===1)!;
  row.withheldFacts=[{...row.fields.name_origin!,field:'name_origin',decision:'excluded',reason:'Synthetic current exclusion'}];
  assert.throws(()=>validateEnrichmentManifest(unsafe),/Excluded research/);
});

test('identity ambiguities, missing records and wrong governorates block enrichment', () => {
  for (const change of [
    (s: ReturnType<typeof enrichmentFixture>) => { s.villages[0].administrative_area_id = 99; },
    (s: ReturnType<typeof enrichmentFixture>) => { s.villages[0].id = 999; },
    (s: ReturnType<typeof enrichmentFixture>) => { s.villages.pop(); },
    (s: ReturnType<typeof enrichmentFixture>) => { s.villages.push({ ...s.villages[0], id: 999 }); },
    (s: ReturnType<typeof enrichmentFixture>) => { s.areas.push({ ...s.areas[0], id: 999 }); }
  ]) {
    const state = enrichmentFixture(); change(state);
    assert.equal(planEnrichment(state).report.canApply, false);
  }
});

test('conflicting coordinates and numeric facts are preserved and block writes, including partial pairs', () => {
  const state = enrichmentFixture(); state.villages[0].latitude = new Prisma.Decimal(32.1);
  const p = planEnrichment(state);
  assert.equal(p.report.canApply, false);
  assert.equal(p.updates.find(u => u.villageId === state.villages[0].id)?.changes.longitude, undefined);
  const withElevation = enrichmentFixture(); withElevation.villages.find(v => v.id === 1)!.elevation = 999;
  assert.equal(planEnrichment(withElevation).report.canApply, false);
  assert.equal(planEnrichment(withElevation).updates.find(u => u.villageId === 1)?.changes.elevation, undefined);
});

test('matching non-null coordinates, names, area, administration and timestamps are never updated', () => {
  const state = enrichmentFixture(); const row = state.villages[0], c = enrichment.localities[0].coordinates;
  row.latitude = new Prisma.Decimal(c.latitude); row.longitude = new Prisma.Decimal(c.longitude);
  row.name_origin = 'Keep existing narrative'; row.local_administration = 'Keep existing council'; row.land_area = new Prisma.Decimal('12.34');
  row.elevation = enrichment.localities.find(l=>l.villageId===row.id)!.fields.elevation!.value as number;
  const p = planEnrichment(state), changes = p.updates.find(u => u.villageId === row.id)!.changes;
  assert.equal(p.report.canApply, false, 'Conflicting local authority is preserved and requires review');
  assert.deepEqual(Object.keys(changes), ['description']);
  assert.equal(p.updates.find(u => u.villageId === row.id)!.updatedAt, row.updated_at);
});

test('bibliography reuses URL variants or uniquely matching metadata without overwrites', () => {
  const state = enrichmentFixture(), spec = enrichment.sources['arij-151090'];
  const existing = { id: 7, title: 'Existing title', publisher: 'Existing publisher', source_url: spec.url.replace('http:','https:').replace('%20',' '), publication_date: null, accessed_at: null, notes: 'Keep this', created_at: new Date(), updated_at: new Date() };
  state.sources.push(existing);
  const p = planEnrichment(state);
  assert.equal(p.report.proposed.sourcesToReuse, 1);
  assert.equal(p.sourcePlans.find(s => s.key === 'arij-151090')!.existing, existing);
  assert.equal(existing.notes,'Keep this');
  assert.equal(p.report.proposed.sourceNotesToAppend,0);
  const appendix=p.sourcePlans.find(s=>s.key==='arij-151090')!.notesToAppend;
  assert.equal(appendix,'','Archived research must not be reintroduced into presentation notes');
  existing.notes+=appendix;
  assert.equal(planEnrichment(state).report.proposed.sourceNotesToAppend,0,'Repeat provenance planning does not append twice');
  state.sources.push({ ...existing, id: 8 });
  assert.equal(planEnrichment(state).report.canApply, false);
  state.sources = [{ ...existing, title: spec.title, publisher: spec.publisher, source_url: null }];
  assert.equal(planEnrichment(state).report.proposed.sourcesToReuse, 1);
  state.sources[0].source_url = 'https://example.org/different-edition.pdf';
  assert.equal(planEnrichment(state).report.canApply, false, 'Matching metadata with a different URL requires review');
  assert.notEqual(sourceKey(enrichment.sources['arij-050420'].url), sourceKey(enrichment.sources['arij-050450'].url), 'Distinct query-based PDFs are not conflated');
  assert.throws(() => sourceKey('file:///private'));
});

test('unordered relations reuse a reversed existing edge and flag incompatible facts', () => {
  const state = enrichmentFixture(), r = enrichment.relations[0];
  const id = (code: string) => enrichment.localities.find(l => l.pcbsCode === code)!.villageId;
  state.relations.push({ id: 1, village_id: id(r.to), related_village_id: id(r.from), relation_type: 'neighbor', distance_km: new Prisma.Decimal('2.00'), notes: 'Keep existing', created_at: new Date(), updated_at: new Date() });
  assert.equal(planEnrichment(state).report.proposed.relationshipsToInsert, 12);
  state.relations[0].relation_type = 'different';
  assert.equal(planEnrichment(state).report.canApply, false);
});

test('approved administrations, seven additional elevations and new neighbor match the field-level research', () => {
  for (const row of approved.localities) {
    const locality = historicalLocality(row.id,row.pcbsCode);
    assert.equal(locality.fields.local_administration!.value,row.local_administration.proposedValue);
    assert.equal(locality.fields.local_administration!.source,'cec2025');
    assert.match(locality.fields.local_administration!.locator,new RegExp('row '+row.local_administration.evidence[0].xlsxRow+';'));
    if(row.elevation.proposedMissingValue!==null) assert.equal(locality.fields.elevation!.value,row.elevation.proposedMissingValue);
    assert.equal(locality.landAreaResearchOnly.proposedDatabaseValue,null);
  }
  assert.equal(enrichment.localities.find(l=>l.villageId===14)!.fields.local_administration!.value,'بلدية طولكرم');
  assert.equal(historicalLocality(15,'100595').fields.local_administration!.value,'مجلس قروي إكتابا');
  const edge=enrichment.relations.find(r=>r.from==='010010'&&r.to==='010005')!;
  assert.equal(edge.relation_type,'neighbor');assert.equal(edge.distance_km,2.78);
  assert.deepEqual(edge.sources,['pcbsJenin']);
  assert.deepEqual(enrichment.localities.filter(l=>!l.fields.elevation).map(l=>l.villageId),[]);
});

test('alternative names reject duplicate spelling, unsupported classification and missing source evidence', () => {
  const aliases=enrichment.localities.flatMap(l=>l.alternativeNames);
  assert.equal(aliases.length,6);assert.equal(aliases.filter(n=>n.name_type!=='historical').length,5);
  for(const mutate of [
    (m: typeof enrichment)=>{const row=m.localities.find(l=>l.alternativeNames.length)!;row.alternativeNames.push({...row.alternativeNames[0]});},
    (m: typeof enrichment)=>{m.localities.find(l=>l.alternativeNames.length)!.alternativeNames[0].source='unregistered';},
    (m: typeof enrichment)=>{m.localities.find(l=>l.alternativeNames.length)!.alternativeNames[0].name_type='historical' as never;}
  ]) {const m=structuredClone(enrichment);mutate(m);assert.throws(()=>validateEnrichmentManifest(m));}
  const state=enrichmentFixture();const l=enrichment.localities.find(l=>l.villageId===3)!,name=l.alternativeNames[0];
  state.names.push({id:1,village_id:3,name:name.name.toUpperCase(),language:'EN',name_type:name.name_type,source_id:null,notes:null,created_at:new Date(),updated_at:new Date()});
  const conflict=planEnrichment(state);assert.equal(conflict.report.canApply,false);
  assert.equal(conflict.namePlans.find(n=>n.villageId===3)!.existing?.id,1);
  state.names=[];state.villages.find(v=>v.id===3)!.name_en='Huwwara';
  assert.equal(planEnrichment(state).report.canApply,false,'Never duplicate a primary name');
});

test('final Kafa and Beit Maqdum interpretations and Qalqas historical name have separate matched provenance', () => {
  assert.deepEqual(finalNames.localities.map(l=>l.villageId),[14,32,33]);
  for (const row of finalNames.localities) {
    const l=historicalLocality(row.villageId,row.pcbsCode);
    assert.equal(l.pcbsCode,row.pcbsCode);assert.equal(l.name_ar,row.name_ar);
    if(row.villageId!==33) assert.equal(l.fields.name_origin?.value??null,row.name_origin);
    if (l.fields.name_origin && row.villageId!==33) {
      assert.equal(l.fields.name_origin.originEvidence!.category,'B');
      assert.equal(l.fields.name_origin.source,row.source);
      assert.equal(enrichment.sources[row.source].url,row.url);
      assert.match(originSourceAppendix(([15,31,32].includes(row.villageId)?retired.sourceSpecifications as unknown as typeof enrichment.sources:enrichment.sources)[row.source]),new RegExp('PCBS '+l.pcbsCode));
    }
  }
  const q=enrichment.localities.find(l=>l.villageId===33)!;
  assert.equal(q.fields.name_origin!.value,'ورد اسم قلقس تاريخيًا بصيغة «خربة قلقس» في المصادر القديمة، ولم يُحسم أصل تسميتها.');
  assert.equal(q.fields.name_origin!.originEvidence!.kind,'recorded_name_note');
  assert.equal(q.fields.name_origin!.source,'finalNameQalqasSwp1883');
  assert.equal(q.alternativeNames.length,1);
  const n=q.alternativeNames[0];
  assert.equal(n.name,'خربة قلقس');assert.equal(n.name_type,'historical');
  assert.equal(n.recordedNameEvidence!.pcbsCode,q.pcbsCode);
  assert.deepEqual(n.supportingSources,['finalNameQalqasSwp1883']);
  assert.equal(enrichment.sources.finalNameKafa2011.year,2011);
  assert.equal(enrichment.sources.finalNameBeitMaqdum2008.publicationDate,'2008-04-19');
  const note=structuredClone(enrichment);note.localities.find(l=>l.villageId===33)!.fields.name_origin!.value='Unsupported claimed derivation';
  assert.throws(()=>validateEnrichmentManifest(note),/Recorded-name note/);
  for(const change of [
    (m:typeof enrichment)=>{delete m.localities.find(l=>l.villageId===33)!.alternativeNames[0].recordedNameEvidence;},
    (m:typeof enrichment)=>{m.localities.find(l=>l.villageId===33)!.alternativeNames[0].recordedNameEvidence!.pcbsCode='999999';},
    (m:typeof enrichment)=>{m.localities.find(l=>l.villageId===33)!.alternativeNames[0].supportingSources=['unverified'];},
    (m:typeof enrichment)=>{m.localities.find(l=>l.villageId===33)!.alternativeNames[0].name_type='transliteration';}
  ]) {const m=structuredClone(enrichment);change(m);assert.throws(()=>validateEnrichmentManifest(m),/Historical|evidence|classification/i);}
});

test('land-area evidence covers every real ID, uses single-locality metric dunums and keeps excluded extents NULL', () => {
  assert.equal(landAreas.localities.length,33);
  for(const row of landAreas.localities) {
    const l=historicalLocality(row.id,row.pcbsCode);
    const latest=numericCompletion.localities.find(n=>n.villageId===row.id&&n.field==='land_area'&&n.status==='approved');
    const final=finalAreas.localities.find(n=>n.villageId===row.id);
    assert.equal(l.pcbsCode,row.pcbsCode);assert.equal(l.fields.land_area?.value??null,final?.value??latest?.proposedValue??row.proposedLandArea);
    if(l.fields.land_area) {
      assert.equal(l.fields.land_area.area!.unit,'metric_dunum');assert.equal(l.fields.land_area.area!.scope,'single_locality');
      assert.equal(l.fields.land_area.area!.kind,'total_locality_land');assert.equal(l.fields.land_area.area!.measurementYear,null);
      assert.equal(l.fields.land_area.source,final?.source??latest?.fact?.source??row.primaryEvidence.sourceKey);
    }
  }
  assert.deepEqual(landAreas.localities.filter(l=>l.proposedLandArea===null).map(l=>l.id),[1,2,3,13,15,31,32]);
  assert.deepEqual(enrichment.localities.filter(l=>!l.fields.land_area).map(l=>l.villageId).sort((a,b)=>a-b),[]);
  assert.equal(enrichment.localities.find(l=>l.villageId===4)!.fields.land_area!.value,7346);
  assert.equal(enrichment.localities.find(l=>l.villageId===14)!.fields.land_area!.value,2000);
  const battir=enrichment.localities.find(l=>l.villageId===28)!.fields.land_area!;
  assert.equal(battir.value,6795);assert.match(battir.locator,/Table 9/);assert.deepEqual(battir.supportingSources,['qaderBattirLand']);
});

test('numeric completion covers all ten reviewed NULLs with exactly five scoped additions and preserves unresolved extents', () => {
  assert.equal(numericCompletion.localities.length,10);
  assert.equal(numericCompletion.localities.filter(l=>l.status==='approved').length,5);
  assert.equal(numericCompletion.contract.squareMetersPerDunum,1000);
  assert.deepEqual(numericCompletion.localities.filter(l=>l.field==='elevation').map(l=>l.villageId),[4,7,27]);
  for(const row of numericCompletion.localities){
    const l=historicalLocality(row.villageId,row.pcbsCode);
    assert.equal(l.pcbsCode,row.pcbsCode);assert.equal(l.name_ar,row.name_ar);
    const f=row.field==='elevation'?l.fields.elevation:l.fields.land_area;
    const final=row.field==='land_area'?finalAreas.localities.find(n=>n.villageId===row.villageId):undefined;
    assert.equal(f?.value??null,final?.value??row.proposedValue);
    if(row.status==='withheld'){assert.ok(row.reason);if(final){assert.equal(f!.source,final.source);assert.equal(f!.area!.scope,'single_locality');}else assert.equal(f,undefined);continue;}
    assert.ok(typeof row.proposedValue==='number'&&row.proposedValue>0);
    assert.equal(f!.source,row.fact!.source);assert.equal(enrichment.sources[f!.source].url,row.sourceUrl);
    assert.equal(row.measurementYear,null);
    if(row.field==='land_area'){assert.equal(f!.area!.unit,'metric_dunum');assert.equal(f!.area!.kind,'total_locality_land');assert.equal(f!.area!.scope,'single_locality');}
  }
  assert.equal(enrichment.localities.find(l=>l.villageId===13)!.fields.elevation!.value,320,'Existing elevation is preserved despite a new source reporting400m');
  const state=enrichmentFixture();
  for(const l of enrichment.localities){const v=state.villages.find(v=>v.id===l.villageId)!;v.latitude=new Prisma.Decimal(l.coordinates.latitude);v.longitude=new Prisma.Decimal(l.coordinates.longitude);for(const [key,f]of Object.entries(l.fields))if(f)Object.assign(v,{[key]:key==='land_area'?new Prisma.Decimal(f.value):f.value});}
  for(const row of numericCompletion.localities.filter(l=>l.status==='approved'))Object.assign(state.villages.find(v=>v.id===row.villageId)!,{[row.field]:null});
  const p=planEnrichment(state);assert(p.report.canApply);assert.equal(p.report.proposed.elevations,3);assert.equal(p.report.proposed.landAreas,2);
  assert.equal(p.report.proposed.villageUpdates,5);for(const u of p.updates)assert.deepEqual(Object.keys(u.changes),[numericCompletion.localities.find(l=>l.villageId===u.villageId&&l.status==='approved')!.field]);
});

test('land-area validation rejects wrong units, built-up or combined scope, unsupported precision and missing measurement metadata', () => {
  const mutate=(fn:(f: NonNullable<typeof enrichment.localities[number]['fields']['land_area']>)=>void)=>{const m=structuredClone(enrichment),f=m.localities.find(l=>l.fields.land_area)!.fields.land_area!;fn(f);assert.throws(()=>validateEnrichmentManifest(m));};
  for(const value of [-1,NaN,Infinity,12.345,100000000])mutate(f=>{f.value=value;});
  mutate(f=>{f.area!.unit='km2' as never;});mutate(f=>{f.area!.scope='combined_localities' as never;});
  mutate(f=>{f.area!.kind='built_up' as never;});mutate(f=>{delete f.area;});
  mutate(f=>{f.area!.measurementYear=undefined as never;});mutate(f=>{f.area!.coverage='';});
  mutate(f=>{f.source='imaginary';});
  const unit=structuredClone(enrichment);unit.landAreaContract.unit='hectare' as never;assert.throws(()=>validateEnrichmentManifest(unit));
});

test('matching Decimal land is a no-op and conflicting non-null areas are preserved and block the batch', () => {
  const s=enrichmentFixture(),l=enrichment.localities.find(l=>l.villageId===5)!,v=s.villages.find(v=>v.id===5)!;
  v.land_area=new Prisma.Decimal(l.fields.land_area!.value);
  const same=planEnrichment(s);assert.equal(same.report.canApply,true);assert.equal(same.updates.find(u=>u.villageId===5)!.changes.land_area,undefined);
  v.land_area=new Prisma.Decimal('12.34');const conflict=planEnrichment(s);
  assert.equal(conflict.report.canApply,false);assert.equal(v.land_area.toString(),'12.34');
  assert.equal(conflict.updates.find(u=>u.villageId===5)!.changes.land_area,undefined);
});
