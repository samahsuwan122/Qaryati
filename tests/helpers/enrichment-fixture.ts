import { enrichment, type EnrichmentState } from '../../prisma/pilot/geography-enrichment';
import { dataset } from '../../prisma/pilot/west-bank';

// Synthetic state with the reviewed local IDs, not a connection to development.
export function enrichmentFixture(): EnrichmentState {
  const date = new Date('2020-01-02T03:04:05.000Z');
  return {
    areas: dataset.governorates.map(g => ({
      id: enrichment.localities.find(l => l.pcbsCode.startsWith(g.key))!.governorateId,
      name_ar: g.name_ar, name_en: g.name_en, area_type: 'governorate', parent_id: null,
      created_at: date, updated_at: date
    })),
    villages: enrichment.localities.map(l => ({
      id: l.villageId, administrative_area_id: l.governorateId,
      name_ar: l.name_ar, name_en: l.villageId === 3 ? 'Huwara' : l.name_en,
      description: l.villageId === 1 ? 'Existing description; preserve verbatim' : null,
      name_origin: null, local_administration: null, latitude: null, longitude: null,
      elevation: null, land_area: null, created_at: date, updated_at: date
    })),
    sources: [], relations: [], nameCount: 0
  };
}
