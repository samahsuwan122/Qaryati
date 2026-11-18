import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { applySeed } from '../../prisma/pilot/west-bank';
import { inspectEnrichment } from '../../prisma/pilot/geography-enrichment';
import { groupVillageIds, villageIdOrder } from '../../prisma/pilot/group-village-ids';
import { villageDatabaseSnapshot, villageForeignKeys } from '../../prisma/pilot/renumber-villages';
import currentMapping from '../../prisma/data/west-bank-village-id-order.json';

test('governorate village grouping: reproducible seed and transactional key permutation',async t=>{
  const url=process.env.TEST_DATABASE_URL;
  assert.ok(url&&/^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname));
  const db=new Client({connectionString:url});await db.connect();
  const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
  try {
    await t.test('fresh seed creates all 33 villages in the approved governorate and internal order',async()=>{
      await prisma.$transaction(applySeed);
      const villages=await prisma.village.findMany({orderBy:{id:'asc'},include:{administrative_area:true}});
      assert.equal(villages.length,33);
      for(const [i,row] of villages.entries()) {
        assert.equal(row.id,i+1);assert.equal(row.name_ar,currentMapping.localities[i].name_ar);
        assert.equal(row.administrative_area.name_ar,currentMapping.localities[i].governorate_ar);
        assert.equal(row.administrative_area_id,currentMapping.localities[i].governorateId);
      }
      const geographyPlan=await prisma.$transaction(inspectEnrichment);
      assert.equal(geographyPlan.report.canApply,true);assert.deepEqual(geographyPlan.report.conflicts,[]);
      const stable=await villageDatabaseSnapshot(db);await prisma.$transaction(applySeed);assert.deepEqual(await villageDatabaseSnapshot(db),stable);
      await assert.rejects(groupVillageIds(db,stable),/Unreviewed village identity/,'Historical operator must reject the newer replacement identities');
      assert.deepEqual(await villageDatabaseSnapshot(db),stable);
      await prisma.village.deleteMany();await prisma.administrativeArea.deleteMany();
    });
    for(let id=1;id<=11;id++) await db.query('INSERT INTO "Administrative_Areas"(id,name_ar,area_type,updated_at) VALUES($1,$2,\'governorate\',now())',[id,villageIdOrder.find(r=>r.governorateId===id)!.governorate_ar]);
    for(const r of villageIdOrder) await db.query('INSERT INTO "Villages"(id,name_ar,name_en,administrative_area_id,description,latitude,longitude,elevation,updated_at) VALUES($1,$2,$3,$4,$5,32.123456,35.123456,-10,now())',[r.previousId,r.name_ar,r.storedNameEn,r.governorateId,'Preserve every field '+r.pcbsCode]);
    await db.query('INSERT INTO "Sources"(id,title,updated_at) VALUES(1,\'Synthetic source\',now())');
    await db.query('INSERT INTO "Village_Names"(village_id,name,language,name_type,source_id,updated_at) VALUES(14,\'Synthetic alias\',\'en\',\'Alternative\',1,now())');
    await db.query('INSERT INTO "Population_Records"(village_id,population_count,reference_date,source_id,updated_at) VALUES(14,123,2020,1,now())');
    await db.query('INSERT INTO "Historical_Events"(village_id,title,description,source_id,updated_at) VALUES(14,\'Synthetic\',\'Keep\',1,now())');
    await db.query('INSERT INTO "Heritage_Items"(village_id,name,description,category,source_id,updated_at) VALUES(14,\'Synthetic\',\'Keep\',\'test\',1,now())');
    await db.query('INSERT INTO "Agriculture"(village_id,activity_name,activity_type,source_id,updated_at) VALUES(14,\'Synthetic\',\'test\',1,now())');
    await db.query('INSERT INTO "Landmarks"(village_id,name,landmark_type,source_id,updated_at) VALUES(14,\'Synthetic\',\'test\',1,now())');
    await db.query('INSERT INTO "Facilities"(village_id,name,facility_type,source_id,updated_at) VALUES(14,\'Synthetic\',\'test\',1,now())');
    for(let i=4;i<15;i++) await db.query('INSERT INTO "Village_Relations"(village_id,related_village_id,relation_type,notes,updated_at) VALUES($1,$2,\'neighbor\',\'Keep edge\',now())',[i,i+1]);
    const before=await villageDatabaseSnapshot(db);
    await t.test('failure after sequence restart restores all rows, cascades and sequence',async()=>{
      const failing=new Proxy(db,{get(target,key){if(key==='query')return async(sql:string,...args:unknown[])=>{const result=await(target.query as (...args:unknown[])=>Promise<unknown>).call(target,sql,...args);if(sql.startsWith('ALTER SEQUENCE'))throw Error('Synthetic late failure');return result;};const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;}}) as Client;
      await assert.rejects(groupVillageIds(failing,before),/Synthetic late failure/);assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('stale backup and unreviewed identities reject all writes',async()=>{
      await db.query('UPDATE "Villages" SET name_ar=$1 WHERE id=14',['Unreviewed name']);
      const edited=await villageDatabaseSnapshot(db);
      await assert.rejects(groupVillageIds(db,before),/Database changed after backup/);
      await assert.rejects(groupVillageIds(db,edited),/Unreviewed village identity/);
      assert.deepEqual(await villageDatabaseSnapshot(db),edited);
      await db.query('UPDATE "Villages" SET name_ar=$1 WHERE id=14',[villageIdOrder.find(r=>r.previousId===14)!.name_ar]);
    });
    await t.test('actual primary keys and all nine dependent references move without losing data',async()=>{
      assert.equal((await villageForeignKeys(db)).length,9);
      const result=await groupVillageIds(db,before);assert.equal(result.changed,11);
      for(const r of villageIdOrder) {
        const row=result.after.tables['public.Villages'].rows.find(v=>v.id===r.villageId)!;
        assert.equal(row.name_ar,r.name_ar);assert.equal(row.administrative_area_id,r.governorateId);
      }
      for(const name of ['Village_Names','Population_Records','Historical_Events','Heritage_Items','Agriculture','Landmarks','Facilities'])assert.equal((await db.query('SELECT village_id FROM "'+name+'"')).rows[0].village_id,5);
      assert.equal(result.after.tables['public.Village_Relations'].rows.length,11);
    });
    await t.test('second execution changes nothing and the next new village ID is 34',async()=>{
      const stable=await villageDatabaseSnapshot(db);assert.equal((await groupVillageIds(db,stable)).changed,0);assert.deepEqual(await villageDatabaseSnapshot(db),stable);
      assert.equal(Number((await db.query('SELECT nextval(\'"Villages_id_seq"\') AS id')).rows[0].id),34);
    });
  }finally{await prisma.$disconnect();await db.end();}
});
