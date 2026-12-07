import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { inspectLocalityReplacement, replacePilotLocalities, verifyReplacementPreservation } from '../../prisma/pilot/replace-localities';
import { villageDatabaseSnapshot } from '../../prisma/pilot/renumber-villages';
import { inspectSeed } from '../../prisma/pilot/west-bank';
import { inspectEnrichment } from '../../prisma/pilot/geography-enrichment';
import { replacementFixture } from '../helpers/replacement-fixture';
import { createIntegrationAdmin } from '../helpers/integration-auth';

test('pilot replacement: dependencies, complete rollback, atomic identities, API and reproducible seeding',async t=>{
  const url=process.env.TEST_DATABASE_URL;assert(url&&/^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname));
  const db=new Client({connectionString:url});await db.connect();
  const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
  const approval={externalReferencesAbsent:true,backupAndArchiveVerified:true};
  try {
    const fixture=replacementFixture();
    for(const table of ['Administrative_Areas','Villages','Sources','Village_Names','Village_Relations']){
      await db.query(`INSERT INTO public."${table}" SELECT * FROM jsonb_populate_recordset(NULL::public."${table}",$1::jsonb)`,[JSON.stringify(fixture.tables['public.'+table].rows)]);
      const max=Math.max(...fixture.tables['public.'+table].rows.map(r=>Number(r.id)))+1;
      await db.query(`ALTER SEQUENCE public."${table}_id_seq" RESTART WITH ${max}`);
    }
    await t.test('READ ONLY dry-run leaves every table and sequence unchanged',async()=>{
      const before=await villageDatabaseSnapshot(db);await db.query('BEGIN READ ONLY');
      try{assert.equal((await inspectLocalityReplacement(db)).plan.replacements,3);}finally{await db.query('ROLLBACK');}
      assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('external-reference confirmation is mandatory',async()=>{
      const before=await villageDatabaseSnapshot(db);await assert.rejects(replacePilotLocalities(db,before,{...approval,externalReferencesAbsent:false}),/confirmation/);assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('teammate child records block retirement and are not reassigned',async()=>{
      await db.query('INSERT INTO "Facilities" (id,village_id,name,facility_type,updated_at) VALUES (901,15,\'Old Iktaba facility\',\'test\',now())');
      const before=await villageDatabaseSnapshot(db);await assert.rejects(replacePilotLocalities(db,before,approval),/Dependent records/);assert.deepEqual(await villageDatabaseSnapshot(db),before);
      await db.query('DELETE FROM "Facilities" WHERE id=901');
    });
    await t.test('new neighbor links also block retirement, preserving their meaning',async()=>{
      await db.query('INSERT INTO "Village_Relations" (id,village_id,related_village_id,relation_type,updated_at) VALUES (901,15,14,\'neighbor\',now())');
      const before=await villageDatabaseSnapshot(db);await assert.rejects(replacePilotLocalities(db,before,approval),/Dependent records/);assert.deepEqual(await villageDatabaseSnapshot(db),before);
      await db.query('DELETE FROM "Village_Relations" WHERE id=901');
    });
    await t.test('late failure rolls back villages, all supplementary rows AND every sequence',async()=>{
      const before=await villageDatabaseSnapshot(db);await assert.rejects(replacePilotLocalities(db,before,approval,async()=>{throw Error('Synthetic late failure');}),/Synthetic late failure/);assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('stale backup snapshot aborts without writes',async()=>{
      const before=await villageDatabaseSnapshot(db), stale=structuredClone(before);stale.tables['public.Roles'].rows.push({id:999});
      await assert.rejects(replacePilotLocalities(db,stale,approval),/changed after backup/);assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('approved replacement preserves 30 rows, all sources, names, neighbors and unrelated tables',async()=>{
      const before=await villageDatabaseSnapshot(db),result=await replacePilotLocalities(db,before,approval);assert.equal(result.changed,3);verifyReplacementPreservation(before,result.after);
      assert.equal((await db.query('SELECT count(*)::int AS n FROM "Sources"')).rows[0].n,92);
      assert.equal((await db.query('SELECT count(*)::int AS n FROM "Village_Relations"')).rows[0].n,13);
      assert.equal((await db.query('SELECT count(*)::int AS n FROM "Village_Names"')).rows[0].n,6);
    });
    await t.test('second replacement and ordinary seed dry-runs propose zero changes',async()=>{
      const before=await villageDatabaseSnapshot(db);assert.equal((await replacePilotLocalities(db,before,approval)).changed,0);
      const pilot=await prisma.$transaction(inspectSeed),geo=await prisma.$transaction(inspectEnrichment);assert.equal(pilot.report.proposedAdditions.villages.length,0);assert.equal(pilot.report.proposedAdditions.governorates.length,0);assert.deepEqual(pilot.conflicts,[]);
      for(const[k,v]of Object.entries(geo.report.proposed))if(k!=='sourcesToReuse')assert.equal(v,0,k);assert(geo.report.canApply);assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('actual next generated ID is 34 in a rolled-back sequence transaction',async()=>{
      const before=await villageDatabaseSnapshot(db);await db.query('BEGIN');try{await db.query('ALTER SEQUENCE "Villages_id_seq" RESTART WITH 34');assert.equal((await db.query('INSERT INTO "Villages" (name_ar,administrative_area_id,updated_at) VALUES (\'Synthetic next identity\',5,now()) RETURNING id')).rows[0].id,34);}finally{await db.query('ROLLBACK');}assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('API list, individual geography, search and governorate filter expose new identities',async()=>{
      const {app}=await import('../../src/server.js'),{prisma:apiDb}=await import('../../src/shared/prisma.js');const admin=await createIntegrationAdmin(apiDb);
      const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const address=server.address();assert(address&&typeof address!=='string');
      const base=`http://127.0.0.1:${address.port}/api/v1/villages`;
      const get=async(s:string)=>{const response=await fetch(base+s,{headers:admin.headers});assert.equal(response.status,200);return await response.json() as any;};
      try{const list=await get('?limit=100');assert.equal(list.pagination.total,33);for(const[id,name]of [[15,'رامين'],[31,'ترقوميا'],[32,'صوريف']]as const){const geo=await get('/'+id+'/geography');assert.equal(geo.name_ar,name);assert(geo.land_area&&geo.elevation&&geo.name_origin);assert.equal((await get('?search='+encodeURIComponent(name))).pagination.total,1);}assert.equal((await get('?governorate_id=11')).pagination.total,3);}finally{await new Promise<void>(r=>server.close(()=>r()));await apiDb.$disconnect();}
    });
  }finally{await prisma.$disconnect();await db.end();}
});
