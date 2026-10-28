import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { applySeed } from '../../prisma/pilot/west-bank';
import { enrichment } from '../../prisma/pilot/geography-enrichment';
import { descriptionRevisions, rewriteDescriptions, validateDescriptionRevision } from '../../prisma/pilot/locality-descriptions';
import { villageDatabaseSnapshot } from '../../prisma/pilot/renumber-villages';
import { enrichmentFixture } from '../helpers/enrichment-fixture';

test('reviewed descriptions: reproducible fresh seed and atomic rewrite on isolated PostgreSQL',async t=>{
  const url=process.env.TEST_DATABASE_URL;
  assert.ok(url&&/^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname));
  const db=new Client({connectionString:url});await db.connect();
  const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
  try{
    await t.test('an empty installation gets all 33 approved descriptions by PCBS identity',async()=>{
      validateDescriptionRevision();
      await prisma.$transaction(applySeed);
      const rows=await prisma.village.findMany();assert.equal(rows.length,33);
      for(const r of descriptionRevisions)assert.equal(rows.find(v=>v.name_ar===r.name_ar)!.description,r.after);
      const stable=await villageDatabaseSnapshot(db);await prisma.$transaction(applySeed);assert.deepEqual(await villageDatabaseSnapshot(db),stable);
      await prisma.village.deleteMany();await prisma.administrativeArea.deleteMany();
    });
    const fixture=enrichmentFixture();
    await prisma.administrativeArea.createMany({data:fixture.areas});
    await prisma.village.createMany({data:fixture.villages.map(v=>({...v,description:descriptionRevisions.find(r=>r.villageId===v.id)!.before}))});
    await prisma.source.create({data:{title:'Synthetic source to preserve',source_url:'https://example.org/fixture'}});
    await prisma.facility.create({data:{village_id:1,name:'Unrelated synthetic facility',facility_type:'test'}});
    for(const r of enrichment.relations)await prisma.villageRelation.create({data:{village_id:enrichment.localities.find(l=>l.pcbsCode===r.from)!.villageId,related_village_id:enrichment.localities.find(l=>l.pcbsCode===r.to)!.villageId,relation_type:'neighbor',notes:'Synthetic relation to preserve'}});
    const before=await villageDatabaseSnapshot(db);
    await t.test('late failure rolls back all 33 text replacements, including SQL-looking old text',async()=>{
      const failing=new Proxy(db,{get(target,key){if(key==='query')return async(sql:string,...args:unknown[])=>{const result=await(target.query as (...args:unknown[])=>Promise<unknown>).call(target,sql,...args);if(sql.startsWith('UPDATE public."Villages"')&&(args[0] as unknown[])?.[1]===33)throw Error('Synthetic late failure');return result;};const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;}}) as Client;
      await assert.rejects(rewriteDescriptions(failing,before),/Synthetic late failure/);
      assert.deepEqual(await villageDatabaseSnapshot(db),before);
    });
    await t.test('an unreviewed late-row change rejects the batch and rolls back earlier replacements',async()=>{
      await db.query('UPDATE "Villages" SET description=$1 WHERE id=33',['Unreviewed edit']);
      const edited=await villageDatabaseSnapshot(db);
      await assert.rejects(rewriteDescriptions(db,edited),/Unreviewed description conflict/);
      assert.deepEqual(await villageDatabaseSnapshot(db),edited);
      await db.query('UPDATE "Villages" SET description=$1 WHERE id=33',[descriptionRevisions.find(r=>r.villageId===33)!.before]);
    });
    await t.test('only descriptions change; all other fields, sources, relations and sequences survive',async()=>{
      const result=await rewriteDescriptions(db,before);assert.equal(result.changed,descriptionRevisions.filter(r=>r.before!==r.after).length);
      for(const r of descriptionRevisions)assert.equal(result.after.tables['public.Villages'].rows.find(v=>v.id===r.villageId)!.description,r.after);
      assert.equal(result.after.tables['public.Sources'].rows.length,1);assert.equal(result.after.tables['public.Village_Relations'].rows.length,enrichment.relations.length);
    });
    await t.test('a second invocation makes zero changes',async()=>{
      const stable=await villageDatabaseSnapshot(db);assert.equal((await rewriteDescriptions(db,stable)).changed,0);assert.deepEqual(await villageDatabaseSnapshot(db),stable);
    });
  }finally{await prisma.$disconnect();await db.end();}
});
