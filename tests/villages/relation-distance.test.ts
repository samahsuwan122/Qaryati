import test from 'node:test';
import assert from 'node:assert/strict';
import { EARTH_RADIUS_KM, haversineKm, roundedHaversineKm } from '../../prisma/pilot/relation-distance';
import { enrichment, validateEnrichmentManifest } from '../../prisma/pilot/geography-enrichment';

test('Haversine handles zero, known angular separations, antimeridian and antipodes',()=>{
  assert.equal(haversineKm(0,0,0,0),0);
  assert.equal(roundedHaversineKm(0,0,0,1),111.19);
  assert.equal(roundedHaversineKm(0,179,0,-179),222.39);
  assert.equal(roundedHaversineKm(0,0,0,180),20015.09);
  assert.equal(roundedHaversineKm(90,0,90,180),0);
  assert.equal(roundedHaversineKm(32,35,31,34),roundedHaversineKm(31,34,32,35));
});
test('invalid or missing coordinate inputs are refused',()=>{
  for(const args of [[91,0,0,0],[0,181,0,0],[0,0,-91,0],[0,0,0,-181],[NaN,0,0,0],[0,Infinity,0,0],[null,0,0,0],[undefined,0,0,0]])assert.throws(()=>haversineKm(...args as [number,number,number,number]),/Invalid WGS84/);
});
test('all13 seeded distances agree with an independent spherical law-of-cosines calculation',()=>{
  assert.equal(enrichment.relations.length,13);validateEnrichmentManifest();
  for(const r of enrichment.relations){
    const a=enrichment.localities.find(l=>l.pcbsCode===r.from)!.coordinates,b=enrichment.localities.find(l=>l.pcbsCode===r.to)!.coordinates,rad=Math.PI/180;
    const cos=Math.sin(a.latitude*rad)*Math.sin(b.latitude*rad)+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.cos((b.longitude-a.longitude)*rad);
    const independentlyCalculated=EARTH_RADIUS_KM*Math.acos(Math.max(-1,Math.min(1,cos)));
    assert.equal(r.distance_km,Number(independentlyCalculated.toFixed(2)));assert(Math.abs(haversineKm(a.latitude,a.longitude,b.latitude,b.longitude)-independentlyCalculated)<1e-6);
  }
  for(const mutate of [(m:typeof enrichment)=>{m.relations[0].distance_km=999;},(m:typeof enrichment)=>{m.relationDistancePolicy!.earthRadiusKm=6371000;},(m:typeof enrichment)=>{delete m.relationDistancePolicy;}]){const m=structuredClone(enrichment);mutate(m);assert.throws(()=>validateEnrichmentManifest(m),/distance or method/);}
});
