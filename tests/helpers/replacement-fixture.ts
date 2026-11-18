import { createHash } from 'node:crypto';
import archive from '../../docs/data/west-bank-pilot-retired-identities-20261028.json';
import source58Review from '../../docs/data/source58-verification-20261028.json';
import { enrichment, sourceKey } from '../../prisma/pilot/geography-enrichment';
import { dataset } from '../../prisma/pilot/west-bank';
import type { DatabaseSnapshot } from '../../prisma/pilot/renumber-villages';

// Complete synthetic pre-replacement state. Retired facts are copied from their
// archived identities; the 30 current identities come from the reviewed manifest.
export function replacementFixture(): DatabaseSnapshot {
  const date='2020-01-02T03:04:05';
  const fields={created_at:date,updated_at:date};
  const tables: Record<string,Record<string,unknown>[]>=Object.fromEntries(['Administrative_Areas','Agriculture','Audit_Logs','Facilities','Heritage_Items','Historical_Events','Landmarks','Population_Records','Roles','Sources','Users','Village_Names','Village_Relations','Villages'].map(t=>[t,[]]));
  tables.Administrative_Areas=dataset.governorates.map(g=>({id:enrichment.localities.find(l=>l.pcbsCode.startsWith(g.key))!.governorateId,name_ar:g.name_ar,name_en:g.name_en,area_type:'governorate',parent_id:null,...fields}));
  tables.Villages=enrichment.localities.map(l=>{
    const old=archive.records.find(r=>r.originalId===l.villageId);
    return old?structuredClone(old.databaseRecord):{id:l.villageId,name_ar:l.name_ar,name_en:l.villageId===3?'Huwara':l.name_en,administrative_area_id:l.governorateId,latitude:l.coordinates.latitude,longitude:l.coordinates.longitude,...Object.fromEntries(Object.entries(l.fields).map(([k,f])=>[k,f!.value])),...fields};
  });
  tables.Sources=structuredClone(archive.sourceDatabaseRecords);
  // This synthetic fixture combines retired locality identities with current
  // geography. Replay the separately reviewed bibliography correction on the
  // copy only; the immutable archive retains Source58's original URL/title.
  const source58=tables.Sources.find(s=>s.id===source58Review.sourceId)!;
  Object.assign(source58,source58Review.changes);
  const sourceId=(key:string)=>tables.Sources.find(s=>s.source_url&&sourceKey(String(s.source_url))===sourceKey(enrichment.sources[key].url))!.id;
  tables.Village_Names=enrichment.localities.filter(l=>![15,31,32].includes(l.villageId)).flatMap(l=>l.alternativeNames.map(n=>({id:0,village_id:l.villageId,name:n.name,language:n.language,name_type:n.name_type,source_id:sourceId(n.source),notes:'Preserve synthetic alias evidence',...fields}))).map((r,i)=>({...r,id:i+1}));
  tables.Village_Relations=enrichment.relations.filter(r=>r.from!=='100730'&&r.to!=='100730').map((r,i)=>({id:i+1,village_id:enrichment.localities.find(l=>l.pcbsCode===r.from)!.villageId,related_village_id:enrichment.localities.find(l=>l.pcbsCode===r.to)!.villageId,relation_type:r.relation_type,distance_km:null,notes:'Preserve synthetic relationship '+i,...fields}));
  return {tables:Object.fromEntries(Object.entries(tables).map(([t,rows])=>['public.'+t,{rows,sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex')}])),sequences:{}};
}
