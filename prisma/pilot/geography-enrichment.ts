import raw from '../data/west-bank-geography-enrichment.json';
import { dataset as pilot, planSeed, validateTarget } from './west-bank';
import villageOrder from '../data/west-bank-village-id-order.json';
import type { Prisma } from '../../src/generated/prisma/client';
import { EARTH_RADIUS_KM, roundedHaversineKm } from './relation-distance';

type Field = 'description' | 'name_origin' | 'elevation' | 'local_administration' | 'land_area';
interface Changes { latitude?: number; longitude?: number; description?: string; name_origin?: string; elevation?: number; local_administration?: string; land_area?: number }
interface AreaEvidence { unit: 'metric_dunum'; kind: 'total_locality_land'; scope: 'single_locality'; coverage: string; measurementYear: number | null; referenceYear: number | null; yearBasis: string }
interface OriginEvidence { category: 'A' | 'B' | 'C'; attribution: string; kind?: 'recorded_name_note' }
interface OriginCitation extends OriginEvidence { villageId: number; pcbsCode: string; name_ar: string; value: string; locator: string }
interface Fact { value: string | number; source: string; locator: string; reliability: string; supportingSources?: string[]; area?: AreaEvidence; originEvidence?: OriginEvidence }
interface AlternativeName {
  name: string; language: 'ar' | 'en'; name_type: 'alternative_spelling' | 'transliteration' | 'historical';
  source: string; supportingSources?: string[]; locator: string; notes: string;
  // Display notes stay short; full research detail remains in the manifest.
  researchNotes?: string;
  recordedNameEvidence?: { kind: 'historical_recorded'; recordedName: string; recordedPeriod: string; pcbsCode: string };
}
export interface EnrichmentManifest {
  version: number; reviewedOn: string; coordinateSystem: string;
  landAreaContract: { unit: 'metric_dunum'; squareMetersPerUnit: 1000; kind: 'total_locality_land'; scope: 'single_locality' };
  sources: Record<string, { title: string; publisher: string; url: string; year: number | null; publicationDate?: string; accessedOn: string; notes: string; sha256?: string; nameOriginCitations?: OriginCitation[]; presentationVersion?: 1; researchNotes?: string; provenanceArchive?: string }>;
  localities: { pcbsCode: string; villageId: number; governorateId: number; name_ar: string; name_en: string;
    coordinates: { latitude: number; longitude: number; crs: string; pointKind: string; source: string; locator: string; featureType: string; referenceId: string; modified: string; version?: number };
    fields: Partial<Record<Field, Fact>>; withheldFacts?: ({ field: Field; decision: 'excluded'; reason: string } & Fact)[]; archivedNameOriginResearch?: Fact[]; alternativeNames: AlternativeName[]; nearbyResearchOnly: string[];
    landAreaResearchOnly: { proposedDatabaseValue: null; reason: string; sourceStatementForReview: string; source: string }; limitations: string[] }[];
  relationDistancePolicy?: { method: 'haversine'; earthRadiusKm: number; unit: 'km'; decimals: 2; meaning: string };
  relations: { from: string; to: string; relation_type: string; distance_km: number | null; sources: string[]; locator: string; notes: string; researchNotes?: string }[];
}
export const enrichment = raw as EnrichmentManifest;

export function originSourceAppendix(spec: EnrichmentManifest['sources'][string]): string {
  if (!spec.nameOriginCitations?.length) return '';
  return '\n\n[Qaryati published name-origin evidence 2026-10-27]\n' +
    'Published interpretations, including local traditions; classification does not assert historical certainty. URL: ' + spec.url + '\n' +
    spec.nameOriginCitations.map(c => `Village ${c.villageId}; PCBS ${c.pcbsCode}; ${c.name_ar}; category ${c.category}; value: ${c.value}; locator: ${c.locator}; attribution: ${c.attribution}`).join('\n');
}

// Research citations remain in the manifest and immutable audit archive. They
// must not be regenerated inside the concise, user-visible bibliography notes.
export function sourcePresentationNotes(spec: EnrichmentManifest['sources'][string]): string {
  if (spec.presentationVersion === 1) return spec.notes;
  return `Publication year: ${spec.year ?? 'unknown'}; ${spec.publicationDate ? 'documented exact publication date' : 'exact publication date unavailable'}. Accessed ${spec.accessedOn} (day precision; UTC midnight is a storage convention, not a known access time). ${spec.notes}` + originSourceAppendix(spec);
}
type Village = Prisma.VillageGetPayload<object>;
export interface EnrichmentState {
  areas: Prisma.AdministrativeAreaGetPayload<object>[];
  villages: Village[];
  sources: Prisma.SourceGetPayload<object>[];
  relations: Prisma.VillageRelationGetPayload<object>[];
  names: Prisma.VillageNameGetPayload<object>[];
}
export function validateEnrichmentTarget(value: string | undefined, nodeEnv = process.env.NODE_ENV) {
  if (nodeEnv === 'production') throw new Error('Production execution is refused.');
  if (!value) throw new Error('Set ENRICHMENT_DATABASE_URL explicitly; no .env/DATABASE_URL fallback.');
  return validateTarget(value);
}
export function sourceKey(value: string): string {
  const u = new URL(value);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('Invalid evidence source URL.');
  u.searchParams.sort();
  // HTTP and HTTPS versions of the same document are a single bibliographic source.
  return u.host.toLowerCase() + decodeURIComponent(u.pathname).replace(/\/$/, '') + u.search;
}
export function validateEnrichmentManifest(m: EnrichmentManifest = enrichment): void {
  if (m.version !== 1 || m.coordinateSystem !== 'EPSG:4326' || m.localities.length !== 33) throw new Error('Invalid enrichment scope/CRS.');
  if (m.landAreaContract?.unit !== 'metric_dunum' || m.landAreaContract.squareMetersPerUnit !== 1000 || m.landAreaContract.kind !== 'total_locality_land' || m.landAreaContract.scope !== 'single_locality') throw new Error('Invalid land-area unit or scope contract.');
  if (new Set(m.localities.map(l => l.pcbsCode)).size !== 33 || new Set(m.localities.map(l => l.villageId)).size !== 33) throw new Error('Duplicate enrichment mapping.');
  const urls = Object.values(m.sources).map(s => sourceKey(s.url));
  if (new Set(urls).size !== urls.length) throw new Error('Duplicate manifest source URL.');
  const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
  // Bibliographic sources include Palmer's 1881 name list; land-measurement
  // years retain their separate, modern-period validation below.
  for (const s of Object.values(m.sources)) if (!s.title.trim() || !s.publisher.trim() || !validDate(s.accessedOn) || (s.publicationDate && (!validDate(s.publicationDate) || Number(s.publicationDate.slice(0,4)) !== s.year)) || (s.year !== null && (!Number.isInteger(s.year) || s.year < 1000 || s.year > 2100))) throw new Error('Invalid evidence source metadata.');
  for (const s of Object.values(m.sources)) if (s.presentationVersion !== undefined && (s.presentationVersion !== 1 || !s.researchNotes || s.provenanceArchive !== 'docs/data/sources-audit-20261028.json' || !s.notes.trim() || s.notes.length > 260 || /https?:\/\/|\{\s*"|Pilot replacement evidence|\[Qaryati/.test(s.notes))) throw new Error('Invalid source presentation or missing provenance archive.');
  const known = (s: string) => { if (!m.sources[s]) throw new Error('Unknown evidence source.'); };
  for (const l of m.localities) {
    const expected = pilot.localities.find(p => p.pcbsCode === l.pcbsCode);
    if (!expected || expected.name_ar !== l.name_ar || expected.name_en !== l.name_en || !Number.isInteger(l.villageId) || l.villageId < 1 || !Number.isInteger(l.governorateId) || l.governorateId < 1) throw new Error('Invalid PCBS identity mapping.');
    const c = l.coordinates;
    if (c.crs !== 'EPSG:4326' || !Number.isFinite(c.latitude) || !Number.isFinite(c.longitude) || c.latitude < 31.2 || c.latitude > 32.6 || c.longitude < 34.9 || c.longitude > 35.65 || !c.pointKind.startsWith('approximate ') || !/^(place\/(village|town|city|hamlet)|P\/PPL)$/.test(c.featureType) || !c.locator || !c.referenceId) throw new Error('Invalid locality coordinate, order, range or point type.');
    for (const n of [c.latitude, c.longitude]) if (Math.abs(n * 1e6 - Math.round(n * 1e6)) > 0.0001) throw new Error('Coordinates exceed database precision.');
    known(c.source);
    for (const withheld of l.withheldFacts ?? []) {
      known(withheld.source);
      if (withheld.decision !== 'excluded' || !withheld.reason || Object.hasOwn(l.fields, withheld.field)) throw new Error('Excluded research fact cannot also be proposed for application.');
    }
    for (const [field, fact] of Object.entries(l.fields)) {
      if (!['description', 'name_origin', 'elevation', 'local_administration', 'land_area'].includes(field) || !fact || !fact.locator || !fact.reliability) throw new Error('Unsupported enrichment field or missing evidence.');
      known(fact.source);
      fact.supportingSources?.forEach(known);
      if (field === 'name_origin') {
        const e = fact.originEvidence;
        if (!e || !['A','B','C'].includes(e.category) || !e.attribution.trim()) throw new Error('Name origin requires a published evidence classification and attribution.');
        if (e.kind === 'recorded_name_note') {
          // A recorded-name note explicitly leaves the derivation unresolved.
          // Its existing historical-name provenance is reused without changing
          // bibliography rows or presenting it as an etymological explanation.
          const n = l.alternativeNames.find(n => n.name_type === 'historical' && n.recordedNameEvidence?.pcbsCode === l.pcbsCode && [n.source,...(n.supportingSources ?? [])].includes(fact.source));
          if (e.category !== 'B' || !n || typeof fact.value !== 'string' || !fact.value.includes(n.name) || !fact.value.includes('لم يُحسم أصل تسميتها')) throw new Error('Recorded-name note requires matched historical evidence and an explicitly unresolved origin.');
        } else for (const key of [fact.source, ...(fact.supportingSources ?? [])]) {
          const citations = m.sources[key].nameOriginCitations?.filter(c => c.villageId === l.villageId) ?? [];
          if (citations.length !== 1 || citations[0].pcbsCode !== l.pcbsCode || citations[0].name_ar !== l.name_ar || citations[0].value !== fact.value || citations[0].category !== e.category || citations[0].attribution !== e.attribution || citations[0].locator !== fact.locator) throw new Error('Name-origin source citation does not match the locality and approved fact.');
        }
      }
      if (field === 'land_area') {
        const a = fact.area;
        const year = (v: unknown) => v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 1900 && v <= 2100);
        if (typeof fact.value !== 'number' || !Number.isFinite(fact.value) || fact.value < 0 || fact.value > 99999999.99 || Math.abs(fact.value*100-Math.round(fact.value*100)) > 1e-6 || !a || a.unit !== 'metric_dunum' || a.kind !== 'total_locality_land' || a.scope !== 'single_locality' || !a.coverage.trim() || !a.yearBasis.trim() || !year(a.measurementYear) || !year(a.referenceYear)) throw new Error('Invalid land-area value, unit, coverage or measurement evidence.');
      } else if (field === 'elevation' ? (typeof fact.value !== 'number' || !Number.isInteger(fact.value) || fact.value < -500 || fact.value > 9000) : (typeof fact.value !== 'string' || !fact.value.trim())) throw new Error('Invalid proposed field value.');
    }
    const names = new Set<string>();
    for (const n of l.alternativeNames) {
      if (!n.name?.trim() || n.name !== n.name.trim() || !['ar','en'].includes(n.language) || !['alternative_spelling','transliteration','historical'].includes(n.name_type) || !n.locator || !n.notes) throw new Error('Invalid alternative name or missing evidence.');
      known(n.source);
      n.supportingSources?.forEach(known);
      if (n.name_type === 'historical') {
        const e = n.recordedNameEvidence;
        if (!e || e.kind !== 'historical_recorded' || e.recordedName !== n.name || e.pcbsCode !== l.pcbsCode || !e.recordedPeriod.trim() || !n.supportingSources?.length || new Set([n.source,...n.supportingSources]).size !== n.supportingSources.length+1) throw new Error('Historical recorded name requires locality-matched evidence, period and distinct supporting source.');
      } else if (n.recordedNameEvidence) throw new Error('Historical recorded-name evidence has incompatible classification.');
      const key = n.language + ':' + n.name.normalize('NFKC').toLowerCase();
      const primaryEnglish = villageOrder.localities.find(v => v.pcbsCode === l.pcbsCode)!.storedNameEn;
      if (names.has(key) || [l.name_ar,primaryEnglish].some(value => value?.normalize('NFKC').toLowerCase() === n.name.normalize('NFKC').toLowerCase())) throw new Error('Duplicate alternative name.');
      names.add(key);
    }
    if (l.landAreaResearchOnly.proposedDatabaseValue !== null) throw new Error('No land-area insertion approved by this evidence batch.');
  }
  for (const [key, spec] of Object.entries(m.sources)) for (const c of spec.nameOriginCitations ?? []) {
    const l = m.localities.find(l => l.villageId === c.villageId), f = l?.fields.name_origin;
    if (!f || ![f.source, ...(f.supportingSources ?? [])].includes(key)) throw new Error('Orphan name-origin source citation.');
  }
  const pairs = new Set<string>();
  for (const r of m.relations) {
    const pair = [r.from, r.to].sort().join(':');
    if (r.from === r.to || pairs.has(pair) || ![r.from, r.to].every(c => m.localities.some(l => l.pcbsCode === c)) || r.relation_type !== 'neighbor' || !r.sources.length || !r.locator) throw new Error('Invalid, duplicate or unverified relationship.');
    if (r.distance_km !== null) {
      const policy=m.relationDistancePolicy,a=m.localities.find(l=>l.pcbsCode===r.from)!.coordinates,b=m.localities.find(l=>l.pcbsCode===r.to)!.coordinates;
      if (!policy || policy.method!=='haversine' || policy.earthRadiusKm!==EARTH_RADIUS_KM || policy.unit!=='km' || policy.decimals!==2 || !policy.meaning.trim() || r.distance_km!==roundedHaversineKm(a.latitude,a.longitude,b.latitude,b.longitude)) throw new Error('Invalid calculated relationship distance or method.');
    }
    pairs.add(pair); r.sources.forEach(known);
  }
}

export function planEnrichment(state: EnrichmentState, m = enrichment) {
  validateEnrichmentManifest(m);
  const identity = planSeed(state.areas, state.villages);
  const conflicts = [...identity.conflicts];
  const preservedDifferences: { villageId: number; field: string; existing: unknown; proposed: unknown; action: string }[] = [];
  const updates: { villageId: number; pcbsCode: string; changes: Changes; updatedAt: Date }[] = [];
  const mappings = m.localities.map(entry => {
    const matched = identity.localities.find(l => l.item.pcbsCode === entry.pcbsCode)?.existing;
    const row = state.villages.find(v => v.id === entry.villageId);
    if (!row || matched?.id !== entry.villageId || row.administrative_area_id !== entry.governorateId) conflicts.push(`Identity/ID/governorate mismatch: PCBS ${entry.pcbsCode}, expected village ${entry.villageId}.`);
    const changes: Changes = {};
    if (row && matched?.id === entry.villageId && row.administrative_area_id === entry.governorateId) {
      const c = entry.coordinates;
      const mismatch = (row.latitude !== null && Number(row.latitude) !== c.latitude) || (row.longitude !== null && Number(row.longitude) !== c.longitude);
      if (mismatch) conflicts.push(`Coordinate conflict: village ${row.id}; existing pair preserved, no partial-pair enrichment.`);
      else {
        if (row.latitude === null) changes.latitude = c.latitude;
        if (row.longitude === null) changes.longitude = c.longitude;
      }
      for (const [field, fact] of Object.entries(entry.fields) as [Field, Fact][]) {
        const old = row[field];
        if (old === null) {
          if (field === 'elevation' || field === 'land_area') changes[field] = fact.value as number;
          else changes[field] = fact.value as string;
        }
        else if (field === 'land_area' ? Number(old) !== fact.value : old !== fact.value) {
          preservedDifferences.push({ villageId: row.id, field, existing: old, proposed: fact.value, action: 'preserve existing non-null value; no overwrite' });
          if (field !== 'description') conflicts.push(`Enrichment field conflict: village ${row.id}, ${field}; existing value preserved.`);
        }
      }
      if (Object.keys(changes).length) updates.push({ villageId: row.id, pcbsCode: entry.pcbsCode, changes, updatedAt: row.updated_at });
    }
    return { pcbsCode: entry.pcbsCode, villageId: entry.villageId, name_ar: row?.name_ar ?? entry.name_ar, existing: row ? { latitude: row.latitude?.toString() ?? null, longitude: row.longitude?.toString() ?? null, description: row.description, name_origin: row.name_origin, elevation: row.elevation, land_area: row.land_area?.toString() ?? null, local_administration: row.local_administration } : null, proposed: { latitude: entry.coordinates.latitude, longitude: entry.coordinates.longitude, ...Object.fromEntries(Object.entries(entry.fields).map(([k,v]) => [k,v!.value])) }, changes };
  });
  const sourcePlans = Object.entries(m.sources).map(([key, spec]) => {
    const sameMetadata = (s: EnrichmentState['sources'][number]) => s.title.trim().toLowerCase() === spec.title.trim().toLowerCase() && s.publisher?.trim().toLowerCase() === spec.publisher.trim().toLowerCase();
    const found = state.sources.filter(s => {
      if (!s.source_url) return sameMetadata(s);
      try { return sourceKey(s.source_url) === sourceKey(spec.url); } catch { return false; }
    });
    if (found.length > 1) conflicts.push(`Ambiguous existing Source for ${key}; no automatic merge.`);
    // An alternate edition or malformed URL needs review, not another silent
    // bibliography insertion under the same title and publisher.
    if (state.sources.some(s => sameMetadata(s) && !found.includes(s))) conflicts.push(`Existing Source metadata has a different/invalid URL for ${key}; review before insertion.`);
    const existing = found.length === 1 ? found[0] : undefined;
    const appendix = spec.presentationVersion === 1 ? '' : originSourceAppendix(spec);
    // Existing bibliography is preserved. Add the explicit claim attribution
    // once, without replacing earlier notes or changing source timestamps.
    const notesToAppend = existing && appendix && !(existing.notes ?? '').includes(appendix) ? appendix : '';
    return { key, spec, existing, notesToAppend };
  });
  const relationPlans = m.relations.map(spec => {
    const a = m.localities.find(l => l.pcbsCode === spec.from)!.villageId;
    const b = m.localities.find(l => l.pcbsCode === spec.to)!.villageId;
    const found = state.relations.filter(r => (r.village_id === a && r.related_village_id === b) || (r.village_id === b && r.related_village_id === a));
    if (found.length > 1 || (found.length === 1 && found[0].relation_type !== spec.relation_type)) conflicts.push(`Existing relationship conflict for ${a}/${b}; existing relation preserved.`);
    return { spec, a, b, existing: found[0] };
  });
  const textKey = (s: string) => s.normalize('NFKC').trim().toLowerCase();
  const namePlans = m.localities.flatMap(l => l.alternativeNames.map(spec => {
    const village = state.villages.find(v => v.id === l.villageId);
    const primary = spec.language === 'ar' ? village?.name_ar : village?.name_en;
    if (primary && textKey(primary) === textKey(spec.name)) conflicts.push(`Alternative name is already a primary name: village ${l.villageId}; no duplicate insertion.`);
    const found = state.names.filter(n => n.village_id === l.villageId && textKey(n.name) === textKey(spec.name) && textKey(n.language) === textKey(spec.language));
    const source = sourcePlans.find(s => s.key === spec.source)!;
    if (found.length > 1 || (found.length === 1 && (found[0].name_type !== spec.name_type || found[0].source_id !== source.existing?.id))) conflicts.push(`Existing alternative name conflict: village ${l.villageId}; type/source preserved.`);
    return { spec, villageId: l.villageId, existing: found[0] };
  }));
  const remainingNulls = Object.fromEntries(['latitude','longitude','description','name_origin','elevation','land_area','local_administration'].map(field => [field, mappings.filter(row => row.existing && row.existing[field as keyof typeof row.existing] === null && !Object.hasOwn(row.changes, field)).map(row => row.villageId)]));
  return {
    updates, sourcePlans, relationPlans, namePlans,
    report: {
      mode: 'dry-run', writesApplied: false, target: '127.0.0.1:5433/qaryati_db',
      actualTotals: { governorates: state.areas.filter(a => a.area_type.toLowerCase() === 'governorate').length, localities: state.villages.length, sources: state.sources.length, alternativeNames: state.names.length, relationships: state.relations.length },
      verified: { coordinatePairs: m.localities.length, approximatePoints: m.localities.length, documentedSurveyedCenters: 0, descriptions: m.localities.filter(l => l.fields.description).length, localAdministrations: m.localities.filter(l => l.fields.local_administration).length, nameOriginsApproved: m.localities.filter(l => l.fields.name_origin).length, elevationsReported: m.localities.filter(l => l.fields.elevation).length, landAreas: m.localities.filter(l => l.fields.land_area).length, landAreaUnit: m.landAreaContract.unit, alternativeNamesForInsertion: namePlans.length, neighboringRelationships: m.relations.length },
      excludedResearch: { nameOrigins: m.localities.flatMap(l => l.withheldFacts ?? []).filter(f => f.field === 'name_origin').length },
      proposed: { villageUpdates: updates.length, coordinatePairs: updates.filter(u => Object.hasOwn(u.changes,'latitude') || Object.hasOwn(u.changes,'longitude')).length, descriptions: updates.filter(u => Object.hasOwn(u.changes,'description')).length, localAdministrations: updates.filter(u => Object.hasOwn(u.changes,'local_administration')).length, nameOrigins: updates.filter(u => Object.hasOwn(u.changes,'name_origin')).length, elevations: updates.filter(u => Object.hasOwn(u.changes,'elevation')).length, landAreas: updates.filter(u => Object.hasOwn(u.changes,'land_area')).length, sourcesToInsert: sourcePlans.filter(s => !s.existing).length, sourcesToReuse: sourcePlans.filter(s => s.existing).length, sourceNotesToAppend: sourcePlans.filter(s => s.notesToAppend).length, relationshipsToInsert: relationPlans.filter(r => !r.existing).length, alternativeNamesToInsert: namePlans.filter(n => !n.existing).length, villagesToCreate: 0 },
      conflicts, preservedDifferences, remainingNulls, mappings,
      sourcePlan: sourcePlans.map(s => ({ key: s.key, url: s.spec.url, action: s.existing ? 'reuse' : 'insert', existingId: s.existing?.id ?? null })),
      sourceNotesPlan: sourcePlans.filter(s => s.notesToAppend).map(s => ({ key: s.key, existingId: s.existing!.id, action: 'append published name-origin citations; preserve existing notes and metadata' })),
      relationshipPlan: relationPlans.map(r => ({ villageId: r.a, relatedVillageId: r.b, distance_km: r.existing ? (r.existing.distance_km===null?null:Number(r.existing.distance_km)) : r.spec.distance_km, action: r.existing ? 'preserve' : 'insert' })),
      alternativeNamePlan: namePlans.map(n => ({ villageId: n.villageId, name: n.spec.name, language: n.spec.language, name_type: n.spec.name_type, source: n.spec.source, action: n.existing ? 'preserve' : 'insert' })),
      canApply: conflicts.length === 0,
      limitations: ['All point coordinates are approximate reference locations, not official centers, area boundaries or surveyed extents.', 'Published name-origin traditions and competing hypotheses are approved with uncertainty; inclusion does not establish historical truth. Artas is preserved verbatim. Prior exclusions remain archived research.', 'Local administrations reflect the official 2025 directory, independently of PCBS 2017 rural/urban classification.', 'land_area is total single-locality land in metric dunums (1000 square meters), as reported for its documented source/reference period; not built-up area, a multi-locality authority extent, a cadastral certificate or a claim of current surveyed boundaries. Unknown measurement years remain explicit null in field evidence.', 'Scalar geography and relations have no Source FK; field-level citations stay in the manifest and research documentation, separately from concise presentation notes. Alternative names reference real Sources.', 'Five additional names are spelling/transliteration variants; Qalqas has one separately evidenced historical recorded name, not a name-origin explanation or official former-name decree. Generated child IDs depend on insertion history; match names by village, name, language, type and source rather than assuming fixed child IDs across installations.', 'Existing non-null village values and timestamps are preserved. Audited sources with presentationVersion=1 retain their metadata and concise notes without appended research; the append-only citation path applies only to legacy source specifications.']
    }
  };
}
export async function inspectEnrichment(tx: Prisma.TransactionClient) {
  return planEnrichment({ areas: await tx.administrativeArea.findMany(), villages: await tx.village.findMany(), sources: await tx.source.findMany(), relations: await tx.villageRelation.findMany(), names: await tx.villageName.findMany() });
}
export async function applyEnrichment(tx: Prisma.TransactionClient) {
  await tx.$executeRawUnsafe('LOCK TABLE "Administrative_Areas", "Villages", "Sources", "Village_Relations", "Village_Names" IN SHARE ROW EXCLUSIVE MODE');
  const plan = await inspectEnrichment(tx);
  if (!plan.report.canApply) throw new Error('Enrichment conflicts; no changes committed. Review dry-run.');
  const sourceIds = new Map<string, number>();
  for (const s of plan.sourcePlans) {
    if (s.existing) {
      if (s.notesToAppend) {
        const changed = await tx.source.updateMany({ where: { id: s.existing.id, notes: s.existing.notes }, data: { notes: (s.existing.notes ?? '') + s.notesToAppend, updated_at: s.existing.updated_at } });
        if (changed.count !== 1) throw new Error('Source notes changed; rolling back.');
      }
      sourceIds.set(s.key,s.existing.id); continue;
    }
    const inserted = await tx.source.create({ data: {
    title: s.spec.title, publisher: s.spec.publisher, source_url: s.spec.url,
    publication_date: s.spec.publicationDate ? new Date(s.spec.publicationDate + 'T00:00:00.000Z') : null,
    accessed_at: new Date(s.spec.accessedOn + 'T00:00:00.000Z'),
    notes: sourcePresentationNotes(s.spec)
    } });
    sourceIds.set(s.key,inserted.id);
  }
  for (const u of plan.updates) {
    // Match only missing fields again, and preserve every existing non-null value,
    // including the timestamp rather than implicitly rewriting it through Prisma.
    const where = { id: u.villageId, ...Object.fromEntries(Object.keys(u.changes).map(k => [k,null])) };
    const result = await tx.village.updateMany({ where, data: { ...u.changes, updated_at: u.updatedAt } });
    if (result.count !== 1) throw new Error('Enrichment row changed; rolling back.');
  }
  for (const r of plan.relationPlans) if (!r.existing) await tx.villageRelation.create({ data: { village_id: r.a, related_village_id: r.b, relation_type: r.spec.relation_type, distance_km: r.spec.distance_km, notes: r.spec.notes } });
  for (const n of plan.namePlans) if (!n.existing) await tx.villageName.create({ data: { village_id: n.villageId, name: n.spec.name, language: n.spec.language, name_type: n.spec.name_type, source_id: sourceIds.get(n.spec.source)!, notes: n.spec.notes } });
  const after = await inspectEnrichment(tx);
  if (after.report.proposed.villageUpdates || after.report.proposed.sourcesToInsert || after.report.proposed.sourceNotesToAppend || after.report.proposed.relationshipsToInsert || after.report.proposed.alternativeNamesToInsert || !after.report.canApply) throw new Error('Enrichment post-check failed; rolling back.');
  return { before: plan.report, after: after.report };
}
