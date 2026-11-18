import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { renumberVillageIds, villageDatabaseSnapshot, villageForeignKeys } from '../../prisma/pilot/renumber-villages';

test('transactional village ID correction on a disposable database', async t => {
  const url=process.env.TEST_DATABASE_URL;
  assert.ok(url && /^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname));
  const db=new Client({connectionString:url});await db.connect();
  try {
    const ids=[1,2,3,4,...Array.from({length:29},(_,i)=>i+6)];
    for(let id=1;id<=11;id++) await db.query('INSERT INTO "Administrative_Areas"(id,name_ar,area_type,updated_at) VALUES($1,$2,\'governorate\',now())',[id,'Synthetic area '+id]);
    for(const [i,id] of ids.entries()) await db.query('INSERT INTO "Villages"(id,name_ar,administrative_area_id,description,latitude,longitude,elevation,updated_at) VALUES($1,$2,$3,$4,32.123456,35.123456,-10,now())',[id,'Synthetic locality '+id,Math.floor(i/3)+1,'Preserve '+id]);
    await db.query('INSERT INTO "Sources"(id,title,updated_at) VALUES(1,\'Unrelated synthetic source\',now())');
    await db.query('INSERT INTO "Village_Names"(village_id,name,language,name_type,source_id,updated_at) VALUES(6,\'Synthetic alias\',\'en\',\'Alternative\',1,now())');
    await db.query('INSERT INTO "Population_Records"(village_id,population_count,reference_date,source_id,updated_at) VALUES(6,123,2020,1,now())');
    await db.query('INSERT INTO "Historical_Events"(village_id,title,description,source_id,updated_at) VALUES(6,\'Synthetic\',\'Keep\',1,now())');
    await db.query('INSERT INTO "Heritage_Items"(village_id,name,description,category,source_id,updated_at) VALUES(6,\'Synthetic\',\'Keep\',\'test\',1,now())');
    await db.query('INSERT INTO "Agriculture"(village_id,activity_name,activity_type,source_id,updated_at) VALUES(6,\'Synthetic\',\'test\',1,now())');
    await db.query('INSERT INTO "Landmarks"(village_id,name,landmark_type,source_id,updated_at) VALUES(6,\'Synthetic\',\'test\',1,now())');
    await db.query('INSERT INTO "Facilities"(village_id,name,facility_type,source_id,updated_at) VALUES(6,\'Synthetic\',\'test\',1,now())');
    for(let i=4;i<15;i++) await db.query('INSERT INTO "Village_Relations"(village_id,related_village_id,relation_type,notes,updated_at) VALUES($1,$2,\'neighbor\',\'Keep synthetic edge\',now())',[ids[i],ids[i+1]]);
    const before=await villageDatabaseSnapshot(db);
    await t.test('late failure rolls back all nine FK cascades AND sequence restart', async()=>{
      const failing=new Proxy(db,{get(target,key){if(key==='query')return async(sql:string,...args:unknown[])=>{const result=await (target.query as (...args:unknown[])=>Promise<unknown>).call(target,sql,...args);if(sql.startsWith('ALTER SEQUENCE'))throw Error('Synthetic late failure');return result;};const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;}}) as Client;
      await assert.rejects(renumberVillageIds(failing,before),/Synthetic late failure/);
      assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('a stale backup snapshot rejects concurrent data edits without modifying IDs',async()=>{
      await db.query('UPDATE "Villages" SET description=\'Concurrent fixture\' WHERE id=1');
      const edited=await villageDatabaseSnapshot(db);
      await assert.rejects(renumberVillageIds(db,before),/Database changed after backup/);
      assert.deepEqual(await villageDatabaseSnapshot(db),edited);
      await db.query('UPDATE "Villages" SET description=\'Preserve 1\' WHERE id=1');
    });
    await t.test('all nine foreign keys cascade while complete row information survives',async()=>{
      assert.equal((await villageForeignKeys(db)).length,9);
      const result=await renumberVillageIds(db,before);assert.equal(result.changed,29);
      assert.deepEqual((await db.query('SELECT id FROM "Villages" ORDER BY id')).rows.map(r=>r.id),Array.from({length:33},(_,i)=>i+1));
      for(const name of ['Village_Names','Population_Records','Historical_Events','Heritage_Items','Agriculture','Landmarks','Facilities'])assert.equal((await db.query('SELECT village_id FROM "'+name+'"')).rows[0].village_id,5);
      assert.equal((await db.query('SELECT count(*)::int AS count FROM "Village_Relations"')).rows[0].count,11);
    });
    await t.test('repeat correction is a no-op and next generated ID is 34',async()=>{
      const stable=await villageDatabaseSnapshot(db);assert.equal((await renumberVillageIds(db,stable)).changed,0);
      assert.deepEqual(await villageDatabaseSnapshot(db),stable);
      assert.equal(Number((await db.query('SELECT nextval(\'"Villages_id_seq"\') AS value')).rows[0].value),34);
    });
  }finally{await db.end();}
});
