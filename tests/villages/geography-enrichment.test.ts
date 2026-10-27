import test from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '../../src/generated/prisma/client';
import evidence from '../../docs/data/west-bank-geography-coordinate-evidence.json';
import altitudeAudit from '../../docs/data/west-bank-geography-elevation-audit.json';
import { dataset } from '../../prisma/pilot/west-bank';
import { enrichment, planEnrichment, sourceKey, validateEnrichmentManifest, validateEnrichmentTarget } from '../../prisma/pilot/geography-enrichment';
import { enrichmentFixture } from '../helpers/enrichment-fixture';
import villageOrder from '../../prisma/data/west-bank-village-id-order.json';
import approved from '../../docs/data/west-bank-missing-geography-research.json';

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
  for (const l of enrichment.localities) {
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
    const fact = enrichment.localities.find(l => l.pcbsCode === row.pcbsCode)!.fields.elevation;
    if (row.pcbsCode === '502765') {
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
  assert.equal(plan.report.proposed.nameOrigins, 1);
  assert.equal(plan.report.excludedResearch.nameOrigins, 22);
  assert.equal(plan.report.remainingNulls.name_origin.length, 32);
  assert.equal(plan.report.proposed.elevations, 30);
  assert.equal(plan.report.proposed.localAdministrations, 33);
  assert.equal(plan.report.proposed.sourcesToInsert, 41);
  assert.equal(plan.report.proposed.relationshipsToInsert, 12);
  assert.equal(plan.report.proposed.alternativeNamesToInsert, 4);
  assert.equal(plan.report.remainingNulls.land_area.length, 33);
  assert.equal(plan.report.preservedDifferences.length, 1);
  assert.equal(plan.updates.find(u => u.villageId === 1)!.changes.description, undefined);
});

test('only independently supported Artas origin is approved; other origin narratives remain excluded', () => {
  const withheld = enrichment.localities.flatMap(l => l.withheldFacts ?? []);
  assert.equal(withheld.length, 22);
  assert.ok(withheld.every(f => f.field === 'name_origin' && f.decision === 'excluded' && f.reason && f.source && f.locator));
  assert.deepEqual(enrichment.localities.filter(l => l.fields.name_origin).map(l => l.villageId), [29]);
  assert.deepEqual(planEnrichment(enrichmentFixture()).updates.filter(u => Object.hasOwn(u.changes, 'name_origin')).map(u => u.villageId), [29]);
  const unsafe = structuredClone(enrichment), row = unsafe.localities.find(l => l.withheldFacts?.length)!;
  row.fields.name_origin = row.withheldFacts![0];
  assert.throws(() => validateEnrichmentManifest(unsafe), /Excluded research/);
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
  assert.equal(planEnrichment(state).report.proposed.relationshipsToInsert, 11);
  state.relations[0].relation_type = 'different';
  assert.equal(planEnrichment(state).report.canApply, false);
});

test('approved administrations, seven additional elevations and new neighbor match the field-level research', () => {
  for (const row of approved.localities) {
    const locality = enrichment.localities.find(l=>l.villageId===row.id)!;
    assert.equal(locality.fields.local_administration!.value,row.local_administration.proposedValue);
    assert.equal(locality.fields.local_administration!.source,'cec2025');
    assert.match(locality.fields.local_administration!.locator,new RegExp('row '+row.local_administration.evidence[0].xlsxRow+';'));
    if(row.elevation.proposedMissingValue!==null) assert.equal(locality.fields.elevation!.value,row.elevation.proposedMissingValue);
    assert.equal(locality.landAreaResearchOnly.proposedDatabaseValue,null);
  }
  assert.equal(enrichment.localities.find(l=>l.villageId===14)!.fields.local_administration!.value,'بلدية طولكرم');
  assert.equal(enrichment.localities.find(l=>l.villageId===15)!.fields.local_administration!.value,'مجلس قروي إكتابا');
  const edge=enrichment.relations.find(r=>r.from==='010010'&&r.to==='010005')!;
  assert.equal(edge.relation_type,'neighbor');assert.equal(edge.distance_km,null);
  assert.deepEqual(edge.sources,['pcbsJenin']);
  assert.deepEqual(enrichment.localities.filter(l=>!l.fields.elevation).map(l=>l.villageId).sort((a,b)=>a-b),[4,7,27]);
});

test('alternative names reject duplicate spelling, unsupported classification and missing source evidence', () => {
  const aliases=enrichment.localities.flatMap(l=>l.alternativeNames);
  assert.equal(aliases.length,4);assert.ok(aliases.every(n=>!n.name_type.includes('historical')));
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
