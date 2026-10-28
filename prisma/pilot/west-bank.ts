import data from '../data/west-bank-pilot.json';
import descriptions from '../data/west-bank-locality-descriptions.json';
import villageOrder from '../data/west-bank-village-id-order.json';
import type { Prisma } from '../../src/generated/prisma/client';

export const dataset = data;
export interface ExistingArea { id: number; name_ar: string; name_en: string | null; area_type: string }
export interface ExistingVillage { id: number; name_ar: string; name_en: string | null; administrative_area_id: number }

// Lookup normalization only: never rewrite stored values or conflate Arabic letters.
export function key(value: string): string {
  return value.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[\s'’‘\-()]+/g, '');
}
type Identity = { name_ar: string; name_en: string; englishAliases: string[]; arabicAliases?: string[] };
// Keep the PCBS spelling as evidence while reproducing the reviewed display
// spelling on empty installations. Existing rows are never renamed.
function storedGovernorateName(item: Identity & { storedNameEn?: string }) { return item.storedNameEn ?? item.name_en; }
function arabicMatch(row: { name_ar: string }, item: Identity) { return [item.name_ar, ...(item.arabicAliases ?? [])].some(n => key(n) === key(row.name_ar)); }
function englishMatch(row: { name_en: string | null }, item: Identity) { return row.name_en !== null && [item.name_en, ...item.englishAliases].some(n => key(n) === key(row.name_en!)); }
function matches(row: { name_ar: string; name_en: string | null }, item: Identity) { return arabicMatch(row, item) || englishMatch(row, item); }
function agrees(row: { name_ar: string; name_en: string | null }, item: Identity) { return arabicMatch(row, item) && (row.name_en === null || englishMatch(row, item)); }

export function validateDataset(): void {
  if (data.referenceYear !== 2017 || data.governorates.length !== 11 || data.localities.length !== 33) throw new Error('Unexpected pilot scope.');
  const governors = new Set(data.governorates.map(g => g.key));
  if (governors.size !== 11 || new Set(data.localities.map(l => l.pcbsCode)).size !== 33) throw new Error('Duplicate pilot identifiers.');
  if (villageOrder.localities.length !== 33 || new Set(villageOrder.localities.map(l=>l.pcbsCode)).size !== 33 || villageOrder.localities.some((l,i)=>l.villageId!==i+1 || !data.localities.some(p=>p.pcbsCode===l.pcbsCode&&p.governorate===l.governorateKey&&p.name_ar===l.name_ar))) throw new Error('Invalid pilot creation order.');
  for (const gov of data.governorates) {
    if (!gov.name_ar.trim() || !gov.name_en.trim() || !Number.isInteger(gov.sourcePage) || data.localities.filter(l => l.governorate === gov.key).length !== 3) throw new Error('Invalid governorate evidence/membership.');
    if (![gov.name_en,...gov.englishAliases].some(n=>key(n)===key(storedGovernorateName(gov)))) throw new Error('Invalid stored governorate spelling.');
  }
  for (const row of data.localities) {
    if (!governors.has(row.governorate) || !/^\d{6}$/.test(row.pcbsCode) || !row.pcbsCode.startsWith(row.governorate) || ![1, 2].includes(row.type) || !row.name_ar.trim() || !row.name_en.trim() || !Number.isInteger(row.sourcePage) || !Number.isInteger(row.directoryPage)) throw new Error('Invalid locality evidence/membership.');
  }
  for (const row of villageOrder.localities) {
    const item = data.localities.find(l => l.pcbsCode === row.pcbsCode)!;
    if (row.storedNameEn !== null && ![item.name_en,...item.englishAliases].some(n => key(n) === key(row.storedNameEn))) throw new Error('Invalid stored pilot name spelling.');
  }
}

export function validateTarget(raw: string | undefined): string {
  if (!raw) throw new Error('Set PILOT_DATABASE_URL explicitly; no .env/DATABASE_URL fallback is used.');
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('Invalid PILOT_DATABASE_URL.'); }
  const options = [...url.searchParams];
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1' || url.port !== '5433' || url.pathname !== '/qaryati_db' || url.hash || options.length > 1 || options.some(([k, v]) => k !== 'schema' || v !== 'public')) {
    throw new Error('Refused target: only 127.0.0.1:5433/qaryati_db is allowed, with no options except schema=public.');
  }
  url.search = ''; // Accept only the known public schema hint, never pg host/service overrides.
  return url.toString();
}

export function planSeed(areas: ExistingArea[], villages: ExistingVillage[]) {
  validateDataset();
  const conflicts: string[] = [];
  const governorates = data.governorates.map(item => {
    const found = areas.filter(row => matches(row, item));
    if (found.length > 1) conflicts.push(`Ambiguous governorate ${item.key}: IDs ${found.map(r => r.id).join(',')}.`);
    const existing = found.length === 1 ? found[0] : undefined;
    if (existing && (existing.area_type.toLowerCase() !== 'governorate' || !agrees(existing, item))) conflicts.push(`Governorate ${item.key} has conflicting type or bilingual identity (ID ${existing.id}).`);
    return { item, existing };
  });
  // Only insertion order changes. Never renumber existing records in a seed.
  // On a fresh empty installation with its initial sequence, these become 1–33.
  const localities = villageOrder.localities.map(order => data.localities.find(l=>l.pcbsCode===order.pcbsCode)!).map(item => {
    const found = villages.filter(row => matches(row, item));
    if (found.length > 1) conflicts.push(`Ambiguous locality ${item.pcbsCode}: IDs ${found.map(r => r.id).join(',')}.`);
    const existing = found.length === 1 ? found[0] : undefined;
    const parent = governorates.find(g => g.item.key === item.governorate)!;
    if (existing && (!parent.existing || existing.administrative_area_id !== parent.existing.id || !agrees(existing, item))) conflicts.push(`Locality ${item.pcbsCode} has conflicting governorate or bilingual identity (ID ${existing.id}).`);
    return { item, existing };
  });
  const areaAdditions = governorates.filter(g => !g.existing).length;
  const villageAdditions = localities.filter(l => !l.existing).length;
  return {
    governorates, localities, conflicts,
    report: {
      datasetVersion: data.version, referenceYear: data.referenceYear,
      existing: { governorates: areas.filter(a => a.area_type.toLowerCase() === 'governorate').length, villages: villages.length },
      proposedAdditions: {
        governorates: governorates.filter(g => !g.existing).map(g => ({ key: g.item.key, name_ar: g.item.name_ar, name_en: storedGovernorateName(g.item) })),
        villages: localities.filter(l => !l.existing).map(l => ({ pcbsCode: l.item.pcbsCode, governorate: l.item.governorate, name_ar: l.item.name_ar, name_en: l.item.name_en }))
      },
      preserved: {
        governorates: governorates.filter(g => g.existing).map(g => ({ key: g.item.key, id: g.existing!.id, name_ar: g.existing!.name_ar, name_en: g.existing!.name_en })),
        villages: localities.filter(l => l.existing).map(l => ({ pcbsCode: l.item.pcbsCode, id: l.existing!.id, name_ar: l.existing!.name_ar, name_en: l.existing!.name_en }))
      },
      conflicts, missingRequiredEvidence: [] as string[],
      unverifiedOptionalFields: ['latitude', 'longitude', 'elevation', 'land_area', 'name_origin', 'local_administration', 'historical names', 'neighbors', 'distances'],
      expectedFinalTotals: conflicts.length ? null : { governorates: areas.filter(a => a.area_type.toLowerCase() === 'governorate').length + areaAdditions, villages: villages.length + villageAdditions },
      selectedTargetTotals: { governorates: 11, localities: 33 },
      note: 'Existing rows are never updated or deleted, including null fields. Unrelated records are preserved and may increase global totals beyond the selected target.'
    }
  };
}

// Caller owns the transaction/connection. CLI has a strict target guard; isolated
// integration tests call these functions only in runner-owned qaryati_test_* DBs.
export async function inspectSeed(tx: Prisma.TransactionClient) {
  const areas = await tx.administrativeArea.findMany({ select: { id: true, name_ar: true, name_en: true, area_type: true }, orderBy: { id: 'asc' } });
  const villages = await tx.village.findMany({ select: { id: true, name_ar: true, name_en: true, administrative_area_id: true }, orderBy: { id: 'asc' } });
  return planSeed(areas, villages);
}

export async function applySeed(tx: Prisma.TransactionClient) {
  // Prevent concurrent seeds and ordinary writers racing these nonunique names.
  // Only apply takes this table lock; dry-run is genuinely READ ONLY.
  await tx.$executeRawUnsafe('LOCK TABLE "Administrative_Areas", "Villages" IN SHARE ROW EXCLUSIVE MODE');
  const plan = await inspectSeed(tx);
  if (plan.conflicts.length) throw new Error('Pilot conflicts; transaction aborted. Run dry-run and review.');
  const ids = new Map<string, number>();
  const governorateOrder=(key:string)=>villageOrder.localities.find(l=>l.governorateKey===key)!.governorateId;
  // Empty installations reproduce the current governorate IDs as well. On a
  // populated database, every existing area's identity and ID still wins.
  for (const { item, existing } of [...plan.governorates].sort((a,b)=>governorateOrder(a.item.key)-governorateOrder(b.item.key))) {
    const area = existing ?? await tx.administrativeArea.create({ data: { name_ar: item.name_ar, name_en: storedGovernorateName(item), area_type: 'governorate' } });
    ids.set(item.key, area.id);
  }
  for (const { item, existing } of plan.localities) if (!existing) {
    const description=descriptions.revisions.find(r=>r.pcbsCode===item.pcbsCode)?.after;
    if(!description) throw new Error('Pilot description evidence missing; rolling back.');
    // Reproduce the reviewed stored spelling (Huwara), keeping PCBS Huwwara as
    // its sourced transliteration variant. Existing names are never rewritten.
    const storedNameEn = villageOrder.localities.find(l => l.pcbsCode === item.pcbsCode)!.storedNameEn;
    await tx.village.create({ data: { name_ar: item.name_ar, name_en: storedNameEn, administrative_area_id: ids.get(item.governorate)!, description } });
  }
  const after = await inspectSeed(tx);
  if (after.conflicts.length || after.report.proposedAdditions.governorates.length || after.report.proposedAdditions.villages.length) throw new Error('Pilot verification failed; rolling back.');
  return { before: plan.report, after: after.report };
}
