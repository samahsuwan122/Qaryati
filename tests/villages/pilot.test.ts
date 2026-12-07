import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dataset, key, planSeed, validateDataset, validateTarget, type ExistingArea, type ExistingVillage } from '../../prisma/pilot/west-bank';

const areas: ExistingArea[] = [
  { id: 1, name_ar: 'نابلس', name_en: 'Nablus', area_type: 'governorate' },
  { id: 2, name_ar: 'قلقيلية', name_en: 'Qalqilya', area_type: 'governorate' }
];
const villages: ExistingVillage[] = [
  { id: 1, name_ar: 'بيت فوريك', name_en: 'Beit Furik', administrative_area_id: 1 },
  { id: 2, name_ar: 'جماعين', name_en: "Jamma'in", administrative_area_id: 1 },
  { id: 3, name_ar: 'حوارة', name_en: 'Huwara', administrative_area_id: 1 },
  { id: 4, name_ar: 'إماتين', name_en: 'Immatin', administrative_area_id: 2 }
];

test('pilot evidence has exactly 11 West Bank governorates, 33 unique source-backed localities and correct membership', () => {
  validateDataset();
  const qalqilya=dataset.governorates.find(g=>g.key==='20')!;
  assert.equal(qalqilya.name_en,'Qalqiliya','Retain the official PCBS spelling');
  assert.equal(planSeed([],[]).report.proposedAdditions.governorates.find(g=>g.key==='20')!.name_en,'Qalqilya','Fresh display spelling matches the existing pilot');
  assert.deepEqual(dataset.governorates.map(g => g.key), ['01', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50']);
  const evidence = readFileSync('tests/fixtures/pcbs-west-bank-selected.csv', 'utf8').trim().split(/\r?\n/).slice(1).map(line => line.split(','));
  assert.equal(evidence.length, 33);
  for (const row of dataset.localities) {
    const source = evidence.find(r => r[0] === row.pcbsCode);
    assert.ok(source, row.name_en);
    assert.deepEqual(source, [row.pcbsCode, row.governorate, String(row.type), String(row.sourcePage), row.name_en]);
  }
  assert.equal(dataset.localities.filter(l => l.type === 1).length, 10);
  assert.equal(dataset.localities.filter(l => l.type === 2).length, 23);
});

test('pilot refuses all non-target connections and pg connection override options', () => {
  const good = 'postgresql://test:test@127.0.0.1:5433/qaryati_db';
  assert.equal(new URL(validateTarget(good + '?schema=public')).search, '');
  for (const raw of [undefined, '', 'not-url', good.replace('127.0.0.1', 'localhost'), good.replace('127.0.0.1', 'remote.example'), good.replace('5433', '5432'), good.replace('qaryati_db', 'production'), good + '?host=remote.example', good + '?hostaddr=203.0.113.1', good + '?schema=other', good + '?schema=public&schema=public', good + '#fragment', good.replace('postgresql:', 'https:')]) assert.throws(() => validateTarget(raw));
});

test('pilot plans only nine governorates and 29 localities and preserves all existing identities', () => {
  const before = structuredClone({ areas, villages });
  const p = planSeed(areas, villages);
  assert.deepEqual(p.report.existing, { governorates: 2, villages: 4 });
  assert.equal(p.report.proposedAdditions.governorates.length, 9);
  assert.equal(p.report.proposedAdditions.villages.length, 29);
  assert.deepEqual(p.report.expectedFinalTotals, { governorates: 11, villages: 33 });
  assert.deepEqual(p.conflicts, []);
  assert.deepEqual({ areas, villages }, before);
  assert.equal(p.report.preserved.villages.find(v => v.id === 3)?.name_en, 'Huwara');
  assert.equal(key('جَمَّاعِين'), key('جماعين'));
  assert.notEqual(key('إماتين'), key('اماتين'));
});

test('pilot fails closed on duplicate identities, wrong governorates and contradictory bilingual names', () => {
  for (const [a, v] of [
    [[...areas, { ...areas[0], id: 90 }], villages],
    [areas, [...villages, { ...villages[0], id: 91 }]],
    [areas, villages.map(v => v.id === 4 ? { ...v, administrative_area_id: 1 } : v)],
    [areas, villages.map(v => v.id === 4 ? { ...v, name_ar: 'مختلف' } : v)],
    [areas.map(a => a.id === 1 ? { ...a, area_type: 'district' } : a), villages]
  ] as [ExistingArea[], ExistingVillage[]][]) {
    const p = planSeed(a, v);
    assert.ok(p.conflicts.length);
    assert.equal(p.report.expectedFinalTotals, null);
  }
  const p = planSeed(areas, villages.map(v => ({ ...v, name_en: null })));
  assert.equal(p.conflicts.length, 0);
  assert.equal(p.report.proposedAdditions.villages.length, 29);
});
