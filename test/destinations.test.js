import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo,unit,seedFromText} from '../src/world.js';
import {basinForSeed} from '../src/inland-water.js';
import {findDestination,lakeShore,riverBank,surfaceLabel} from '../src/destinations.js';
import {BIOMES,biomeClimate,classifyBiome} from '../src/biomes.js';
test('the default seed resolves deterministic forest, desert and coast landing sites',()=>{
 const seed=seedFromText('Aster'),from=fromGeo(.31,.53),sun=unit([.271,.739,.617]);
 for(const kind of [BIOMES.temperate,BIOMES.desert,BIOMES.coast]){
  const site=findDestination(from,sun,seed,kind);
  assert.ok(site,kind);
  assert.deepEqual(site,findDestination(from,sun,seed,kind));
  const {temperature,moisture}=biomeClimate(site.direction,site.h,seed);
  assert.equal(classifyBiome(site.h,temperature,moisture),kind);
 }
 assert.equal(findDestination(from,sun,seed,'Atlantis'),null);
});

test('mountain destination is a low-slope ledge with higher terrain in view',async()=>{
 const {findMountainVista}=await import('../src/destinations.js');
 for(const name of ['Aster','Voyager','Night','Atlas','123']){
  const seed=seedFromText(name),from=fromGeo(.31,.53);
  const site=findMountainVista(from,[.271,.739,.617],seed);
  assert.ok(site && site.maxRise>=290 && site.peaks>=2 && site.slope<.55,name);
  assert.deepEqual(site,findMountainVista(from,[.271,.739,.617],seed));
 }
});

test('lake and river destinations keep the selected seed when labeling land and inland water',()=>{
 for(const seed of ['Night','Aster','123','Voyager'].map(seedFromText)){
  assert.equal(surfaceLabel(basinForSeed(seed).d,seed),'Inland water');
  for(const locate of [lakeShore,riverBank]){
   const point=locate(seed);
   assert.deepEqual(locate(seed),point);
   assert.doesNotMatch(surfaceLabel(point,seed),/Ocean|Inland water/);
  }
 }
});
