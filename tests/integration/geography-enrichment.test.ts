import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../../src/generated/prisma/client';
import { enrichment, inspectEnrichment, applyEnrichment, sourcePresentationNotes } from '../../prisma/pilot/geography-enrichment';
import { enrichmentFixture } from '../helpers/enrichment-fixture';
import { applySeed } from '../../prisma/pilot/west-bank';
import { createIntegrationAdmin } from '../helpers/integration-auth';

test('enrichment transactions on a runner-owned, disposable PostgreSQL database', async t => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url && /^\/qaryati_test_[a-f0-9]{16}$/.test(new URL(url).pathname), 'Use the integration runner, never development.');
  assert.equal(process.env.DATABASE_URL, url);
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const transaction = <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => db.$transaction(fn, { isolationLevel: 'ReadCommitted', timeout: 30000, maxWait: 30000 });
  const snapshot = async (tx: Prisma.TransactionClient) => {
    const tables = await tx.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`;
    const result = [];
    for (const { tablename } of tables) {
      const quoted = '"' + tablename.replace(/"/g, '""') + '"';
      result.push({ table: tablename, rows: await tx.$queryRawUnsafe(`SELECT row_to_json(t)::text AS row FROM public.${quoted} t ORDER BY row_to_json(t)::text`) });
    }
    return result;
  };
  try {
    await t.test('a fresh pilot plus enrichment reproduces five variants and one historical recorded name', async () => {
      await assert.rejects(transaction(async tx => {
        await applySeed(tx);
        await applyEnrichment(tx);
        assert.equal(await tx.village.count(),33);
        assert.equal((await tx.administrativeArea.findUniqueOrThrow({where:{id:2}})).name_en,'Qalqilya');
        assert.equal((await tx.village.findUniqueOrThrow({where:{id:3}})).name_en,'Huwara');
        assert.equal(await tx.villageName.count(),6);
        assert.equal(await tx.source.count(),92);
        assert.equal(await tx.villageRelation.count(),13);
        // Child IDs depend on insertion history. Verify the six name identities
        // and their real source links, rather than assuming fixed IDs 5 and 6.
        const names=await tx.villageName.findMany({include:{source:true}});
        for(const locality of enrichment.localities)for(const spec of locality.alternativeNames){
          const row=names.find(n=>n.village_id===locality.villageId&&n.name===spec.name&&n.language===spec.language);
          assert.ok(row);assert.equal(row.name_type,spec.name_type);assert.equal(row.notes,spec.notes);
          assert.equal(row.source?.source_url,enrichment.sources[spec.source]!.url);
        }
        const stable=await snapshot(tx);
        await applySeed(tx);await applyEnrichment(tx);
        assert.deepEqual(await snapshot(tx),stable,'Repeated fresh initialization preserves generated IDs, values and FK links');
        assert.equal(await tx.village.count({where:{local_administration:{not:null}}}),33);
        assert.equal(await tx.village.count({where:{land_area:{not:null}}}),33);
        assert.equal(await tx.village.count({where:{name_origin:{not:null}}}),33);
        throw new Error('Rollback fresh-install fixture');
      }), /Rollback fresh-install fixture/);
      assert.equal(await db.village.count(),0);
    });
    const fixture = enrichmentFixture();
    await db.administrativeArea.createMany({ data: fixture.areas });
    await db.village.createMany({ data: fixture.villages });
    const spec = enrichment.sources['arij-151090'];
    const source = await db.source.create({ data: { title: 'Preserve pre-existing source metadata', publisher: 'Synthetic fixture', source_url: spec.url.replace('http:', 'https:'), notes: 'Do not overwrite', publication_date: new Date('2001-02-03') } });
    const alias = await db.villageName.create({ data: { village_id: 1, name: 'Synthetic existing alias', language: 'en', name_type: 'Alternative', source_id: source.id } });
    const jiftlikId = enrichment.localities.find(l => l.pcbsCode === '351140')!.villageId;
    const reverse = await db.villageRelation.create({ data: { village_id: jiftlikId, related_village_id: 1, relation_type: 'neighbor', distance_km: 12.34, notes: 'Preserve synthetic distance and orientation' } });
    await db.facility.create({ data: { village_id: 1, name: 'Unrelated fixture facility', facility_type: 'test' } });
    const original = await db.village.findMany({ orderBy: { id: 'asc' } });
    const before = await transaction(snapshot);

    await t.test('dry-run uses READ ONLY, leaves every table and sequence untouched', async () => {
      const seq = await db.$queryRaw`SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename`;
      const p = await db.$transaction(async tx => {
        await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
        const flag = await tx.$queryRaw<{ transaction_read_only: string }[]>`SHOW transaction_read_only`;
        assert.equal(flag[0].transaction_read_only, 'on');
        return inspectEnrichment(tx);
      }, { isolationLevel: 'RepeatableRead' });
      assert.equal(p.report.canApply, true); assert.equal(p.report.proposed.sourcesToReuse, 1);
      assert.equal(p.report.proposed.sourcesToInsert, 91); assert.equal(p.report.proposed.relationshipsToInsert, 12);
      assert.equal(p.report.proposed.sourceNotesToAppend,0);
      assert.equal(p.report.proposed.nameOrigins,33);
      assert.equal(p.report.proposed.landAreas,33);
      assert.equal(p.report.proposed.alternativeNamesToInsert,6);
      assert.deepEqual(await transaction(snapshot), before);
      assert.deepEqual(await db.$queryRaw`SELECT sequencename,last_value FROM pg_sequences WHERE schemaname='public' ORDER BY sequencename`, seq);
    });
    await t.test('conflicting facts abort before insertion and preserve all data', async () => {
      await db.village.update({ where: { id: 6 }, data: { latitude: 32.1 } });
      const conflicting = await transaction(snapshot);
      await assert.rejects(transaction(applyEnrichment), /conflicts/);
      assert.deepEqual(await transaction(snapshot), conflicting);
      await db.village.update({ where: { id: 6 }, data: { latitude: null, updated_at: original.find(v => v.id === 6)!.updated_at } });
      assert.deepEqual(await transaction(snapshot), before);
    });
    await t.test('a late failure rolls back all row changes atomically', async () => {
      await assert.rejects(transaction(async tx => { await applyEnrichment(tx); throw new Error('Synthetic late failure'); }), /Synthetic late failure/);
      assert.deepEqual(await transaction(snapshot), before);
      // PostgreSQL sequences are nontransactional; gaps after a rolled-back APPLY
      // are expected. A dry-run never invokes nextval (checked above).
    });
    await t.test('a conflicting existing land total aborts the entire batch without changing rows', async () => {
      await db.village.update({where:{id:5},data:{land_area:123.45}});
      const conflicting=await transaction(snapshot);
      await assert.rejects(transaction(applyEnrichment),/conflicts/);
      assert.deepEqual(await transaction(snapshot),conflicting);
      await db.village.update({where:{id:5},data:{land_area:null,updated_at:original.find(v=>v.id===5)!.updated_at}});
      assert.deepEqual(await transaction(snapshot),before);
    });
    await t.test('two simultaneous apply attempts serialize and seed once without duplicate sources or edges', async () => {
      const results = await Promise.all([transaction(applyEnrichment), transaction(applyEnrichment)]);
      assert.deepEqual(results.map(r => r.before.proposed.villageUpdates).sort((a,b) => a-b), [0,33]);
      assert.equal(await db.village.count(), 33); assert.equal(await db.administrativeArea.count(), 11);
      assert.equal(await db.source.count(), 92); assert.equal(await db.villageRelation.count(), 13);
      assert.equal(await db.villageName.count(), 7);
      const labad = await db.source.findFirstOrThrow({ where: { source_url: enrichment.sources.labad.url } });
      assert.equal(labad.publication_date?.toISOString().slice(0,10), '2009-08-04');
      const unknownDate = await db.source.findFirstOrThrow({ where: { source_url: enrichment.sources.osm.url } });
      assert.equal(unknownDate.publication_date, null, 'A publication year never invents a January 1 date');
      assert.equal(unknownDate.accessed_at?.toISOString(), '2026-10-26T00:00:00.000Z');
      assert.deepEqual(await db.source.findUnique({ where: { id: source.id } }), source);
      for (const spec of Object.values(enrichment.sources).filter(s=>s.presentationVersion===1)) {
        if (spec.url === source.source_url || spec.url.replace('http:','https:') === source.source_url) continue;
        assert.equal((await db.source.findFirstOrThrow({where:{source_url:spec.url}})).notes,sourcePresentationNotes(spec));
      }
      assert.deepEqual(await db.villageName.findUnique({ where: { id: alias.id } }), alias);
      assert.deepEqual(await db.villageRelation.findUnique({ where: { id: reverse.id } }), reverse);
      const after = await db.village.findMany({ orderBy: { id: 'asc' } });
      for (const old of original) {
        const current = after.find(v => v.id === old.id)!;
        for (const key of Object.keys(old) as (keyof typeof old)[]) if (old[key] !== null) assert.deepEqual(current[key], old[key], `Preserve non-null ${old.id}.${key}`);
        const evidence = enrichment.localities.find(l => l.villageId === old.id)!;
        assert.equal(Number(current.latitude), evidence.coordinates.latitude);
        assert.equal(Number(current.longitude), evidence.coordinates.longitude);
        assert.equal(current.name_origin, evidence.fields.name_origin?.value ?? null);
        if(evidence.fields.land_area) assert.equal(Number(current.land_area),evidence.fields.land_area.value);else assert.equal(current.land_area,null);
        assert.equal(current.local_administration, evidence.fields.local_administration!.value);
        assert.equal(current.elevation, evidence.fields.elevation?.value ?? null);
      }
      const afterAll = await transaction(snapshot);
      for (const table of before.filter(row => !['Villages','Sources','Village_Relations','Village_Names'].includes(row.table))) assert.deepEqual(afterAll.find(row => row.table === table.table), table);
      const names = await db.villageName.findMany({include:{source:true}});
      for (const name of names.filter(n=>n.id!==alias.id)) {
        assert.ok(['alternative_spelling','transliteration','historical'].includes(name.name_type));
        assert.ok(name.source?.source_url); assert.equal(name.source_id,name.source!.id);
      }
      assert.deepEqual(await db.$queryRaw`SELECT v.id FROM "Villages" v LEFT JOIN "Administrative_Areas" a ON a.id=v.administrative_area_id WHERE a.id IS NULL`, []);
      assert.deepEqual(await db.$queryRaw`SELECT 1 FROM "Village_Relations" GROUP BY LEAST(village_id,related_village_id),GREATEST(village_id,related_village_id) HAVING COUNT(*)>1`, []);
    });
    await t.test('Qalqas keeps its unresolved-origin note and exposes one sourced historical name on names and geography APIs', async () => {
      for(const id of [14,32])assert.equal((await db.village.findUniqueOrThrow({where:{id}})).name_origin,enrichment.localities.find(l=>l.villageId===id)!.fields.name_origin!.value);
      assert.equal((await db.village.findUniqueOrThrow({where:{id:33}})).name_origin,enrichment.localities.find(l=>l.villageId===33)!.fields.name_origin!.value);
      const recorded=await db.villageName.findMany({where:{village_id:33},include:{source:true}});
      assert.equal(recorded.length,1);assert.equal(recorded[0].name,'خربة قلقس');assert.equal(recorded[0].name_type,'historical');assert.equal(recorded[0].source!.source_url,enrichment.sources.finalNameQalqasWiki.url);
      const {app}=await import('../../src/server.js');const {prisma:apiDb}=await import('../../src/shared/prisma.js');const admin=await createIntegrationAdmin(apiDb);
      const server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));const addr=server.address();assert.ok(addr&&typeof addr!=='string');
      try {
        const base=`http://127.0.0.1:${addr.port}/api/v1/villages/33`;
        for(const route of ['/names','/geography']){const response=await fetch(base+route,{headers:admin.headers});assert.equal(response.status,200);const body=await response.json() as any;const names=route==='/names'?body:body.names;assert.equal(names.length,1);assert.equal(names[0].name,'خربة قلقس');assert.equal(names[0].name_type,'historical');assert.equal(names[0].source_id,recorded[0].source_id);if(route==='/geography')assert.equal(body.name_origin,enrichment.localities.find(l=>l.villageId===33)!.fields.name_origin!.value);}
      } finally {await new Promise<void>((resolve,reject)=>server.close((e?:Error)=>e?reject(e):resolve()));await apiDb.$disconnect();}
    });
    await t.test('repeated seed is a complete row-level no-op', async () => {
      const stable = await transaction(snapshot);
      const result = await transaction(applyEnrichment);
      assert.equal(result.before.proposed.villageUpdates, 0); assert.equal(result.before.proposed.sourcesToInsert, 0); assert.equal(result.before.proposed.relationshipsToInsert, 0);
      assert.equal(result.before.proposed.alternativeNamesToInsert,0);
      assert.equal(result.before.proposed.landAreas,0);
      assert.equal(result.before.proposed.sourceNotesToAppend,0);
      assert.deepEqual(await transaction(snapshot), stable);
    });
    await t.test('API returns exact metric-dunum totals and omits unknown areas on all village reads', async () => {
      const {app}=await import('../../src/server.js');
      const {prisma:apiDb}=await import('../../src/shared/prisma.js');const admin=await createIntegrationAdmin(apiDb);
      const server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));
      const address=server.address();assert.ok(address&&typeof address!=='string');
      const base=`http://127.0.0.1:${address.port}/api/v1/villages`;
      const get=async(path:string)=>{const r=await fetch(base+path,{headers:admin.headers});assert.equal(r.status,200);return r.json() as Promise<any>;};
      try {
        const all=await get('?limit=100');assert.equal(all.pagination.total,33);
        for(const l of enrichment.localities){
          const one=await get('/'+l.villageId);
          for(const body of [all.data.find((v:{id:number})=>v.id===l.villageId),one.data,await get('/'+l.villageId+'/geography')]){
            if(l.fields.land_area) {assert.equal(typeof body.land_area,'number');assert.equal(body.land_area,l.fields.land_area.value);}
            else assert.equal(Object.hasOwn(body,'land_area'),false);
            if(l.fields.name_origin) assert.equal(body.name_origin,l.fields.name_origin.value);
            else assert.equal(Object.hasOwn(body,'name_origin'),false);
          }
        }
      } finally {await new Promise<void>((resolve,reject)=>server.close((e?:Error)=>e?reject(e):resolve()));await apiDb.$disconnect();}
    });
    await t.test('production CLI refuses even an isolated alternate database before connecting', () => {
      const child = spawnSync(process.execPath, ['--import','tsx','prisma/seed-geography-enrichment.ts','--apply'], { encoding: 'utf8', env: { ...process.env, ENRICHMENT_DATABASE_URL: url, NODE_ENV: 'test' } });
      assert.equal(child.status, 1); assert.match(child.stderr, /Refused target/);
      assert.doesNotMatch(child.stdout, /Confirmed enrichment target/);
    });
  } finally { await db.$disconnect(); }
});
