import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import audit from '../../docs/data/sources-audit-20261028.json';
import shortNotes from '../../docs/data/source-short-notes-20261028.json';
import source58Review from '../../docs/data/source58-verification-20261028.json';
import { enrichment, sourcePresentationNotes, validateEnrichmentManifest, planEnrichment } from '../../prisma/pilot/geography-enrichment';
import { enrichmentFixture } from '../helpers/enrichment-fixture';

test('all 92 original source rows and seed provenance are retained before cleanup', () => {
  assert.equal(audit.records.length,92);
  assert.equal(new Set(audit.records.map(r=>r.id)).size,92);
  for(const r of audit.records){
    assert.equal(createHash('sha256').update(JSON.stringify(r.original)).digest('hex'),r.originalSha256);
    assert.equal(r.original.source_url,r.expected.source_url);
    assert.equal(r.original.accessed_at,r.expected.accessed_at);
    assert.equal(r.original.created_at,r.expected.created_at);
    assert.equal(r.original.updated_at,r.expected.updated_at);
    assert.ok(Object.keys(r.proposedChanges).every(k=>['notes','title','publisher','publication_date'].includes(k)));
    assert.equal(r.originalSeedSpecification.url,r.original.source_url);
  }
  const doubtful=audit.records.find(r=>r.id===58)!;
  assert.equal(doubtful.status,'unverified');assert.deepEqual(doubtful.proposedChanges,{});
  assert.deepEqual(doubtful.expected,doubtful.original);
});

test('fresh seed presentation is concise while active and retired claims remain archived', () => {
  validateEnrichmentManifest();
  for(const r of audit.records){
    const spec=enrichment.sources[r.key]!;
    const current=shortNotes.records.find(s=>s.id===r.id)!;
    assert.equal(sourcePresentationNotes(spec),r.id===58?source58Review.expected.notes:current.notes);
    assert.equal(spec.title,r.id===58?source58Review.expected.title:r.expected.title);assert.equal(spec.publisher,r.expected.publisher);
    if(r.id===58){assert.ok(spec.researchNotes!.startsWith(r.originalSeedSpecification.notes));assert.ok(spec.researchNotes!.includes('source58-verification-20261028.json'));}
    else assert.equal(spec.researchNotes,r.originalSeedSpecification.notes);
    assert.ok(spec.provenanceArchive);assert.ok(spec.notes.length<=260);
    assert.ok(spec.notes.split(/\s+/).length>=3&&spec.notes.split(/\s+/).length<=8);
    assert.doesNotMatch(spec.notes,/[A-Za-z0-9{}\[\]\n]/);
    assert.doesNotMatch(spec.notes,/https?:\/\/|\{\s*"|Pilot replacement|\[Qaryati/);
    assert.deepEqual(spec.nameOriginCitations,r.originalSeedSpecification.nameOriginCitations);
  }
  const manifest=structuredClone(enrichment);
  manifest.sources.osm.provenanceArchive=undefined;
  assert.throws(()=>validateEnrichmentManifest(manifest),/provenance archive/);
  manifest.sources.osm={...enrichment.sources.osm,notes:'https://example.org/research'};
  assert.throws(()=>validateEnrichmentManifest(manifest),/presentation/);
});

test('reusing an existing audited source never appends research or overwrites metadata', () => {
  const state=enrichmentFixture(), now=new Date('2026-10-28T00:00:00Z');
  state.sources=Object.values(enrichment.sources).filter(s=>s.presentationVersion===1).map((s,i)=>({id:i+1,title:'Existing title '+i,publisher:'Existing publisher',source_url:s.url,notes:'Existing note',publication_date:null,accessed_at:null,created_at:now,updated_at:now}));
  const before=structuredClone(state.sources),plan=planEnrichment(state);
  assert.equal(plan.report.proposed.sourceNotesToAppend,0);
  assert.equal(plan.report.proposed.sourcesToReuse,92);
  assert.deepEqual(state.sources,before);
});

test('short notes preserve every original source row and source58 audit uncertainty', () => {
  assert.equal(shortNotes.records.length,92);
  for(const r of shortNotes.records){
    const previous=audit.records.find(s=>s.id===r.id)!;
    assert.deepEqual(r.before,previous.expected);
    assert.equal(createHash('sha256').update(JSON.stringify(r.before)).digest('hex'),r.beforeSha256);
    assert.equal(r.sourceUrl,r.before.source_url);
    assert.equal(r.auditStatus,previous.status);
    assert.equal(r.evidenceArchive,'docs/data/sources-audit-20261028.json');
    assert.deepEqual(r.originalSeedSpecification.nameOriginCitations,previous.originalSeedSpecification.nameOriginCitations);
  }
  assert.equal(shortNotes.records.find(r=>r.id===58)!.auditStatus,'unverified');
  assert.equal(shortNotes.records.find(r=>r.id===58)!.notes,'مرجع بحثي قيد التحقق.','Earlier status is archived, not rewritten');
  assert.equal(enrichment.sources.palquraOrigin19.notes,source58Review.expected.notes);
});

test('source58 retains the same locality and published article with exact claim boundaries', () => {
  const r=source58Review,s=enrichment.sources.palquraOrigin19;
  assert.equal(r.sourceId,58);assert.equal(r.original.publisher,r.expected.publisher);
  assert.equal(r.original.publication_date,r.expected.publication_date);
  assert.equal(r.original.accessed_at,r.expected.accessed_at);
  assert.equal(r.original.updated_at,r.expected.updated_at);
  const old=new URL(r.original.source_url),now=new URL(s.url);
  assert.equal(old.pathname,now.pathname);assert.equal(now.hostname,'www.palqura.com');
  assert.equal(s.title,r.expected.title);assert.equal(s.notes,'رواية منشورة عن تسمية بلعين.');
  assert.equal(s.notes.split(/\s+/).length,5);
  assert.deepEqual(s.nameOriginCitations,r.originalSeedSpecification.nameOriginCitations);
  assert.equal(r.verificationEvidence.liveHttpValidated,false);
  assert.equal(r.claimMatrix[0].supportedBySource58,true);
  assert.equal(r.claimMatrix[1].supportedBySource58,false);
  assert.equal(r.claimMatrix[1].supportedByExistingSource,21);
  assert.equal(enrichment.localities.find(l=>l.villageId===19)!.fields.name_origin!.value,r.seedUses[0].value);
});
