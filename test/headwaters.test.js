import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOMES,biomeClimate,classifyBiome} from '../src/biomes.js';
import {basinForSeed,riverCenter,riverHalfWidth,riverSurface,watershedDirection} from '../src/inland-water.js';
import {relief} from '../src/landing.js';
import {seedFromText} from '../src/world.js';

test('cold headwaters have a broad trough, two snowy flanks and a headwall',()=>{
 for(const name of ['Voyager','123']){
  const seed=seedFromText(name),b=basinForSeed(seed);
  const sample=(y,offset)=>{
   const d=watershedDirection(b,riverCenter(b,y)+offset,y);
   const h=relief(d,seed),{temperature,moisture}=biomeClimate(d,h,seed);
   return {h,type:classifyBiome(h,temperature,moisture)};
  };
  for(const k of [1.72,2,2.2]){
   const y=k*b.length,level=riverSurface(b,y);
   assert.ok(sample(y,0).h<level);
   for(const side of [-1,1]){
    const floor=sample(y,side*2000);
    assert.ok(floor.h>level&&floor.h<level+200);
    const flank=Array.from({length:41},(_,i)=>sample(y,side*(6500+i*150)));
    assert.ok(flank.some(p=>p.h>level+1550&&p.type===BIOMES.ice));
   }
  }
  const wall=sample(b.length*2.4+6500,0);
  assert.ok(wall.h>b.level+1800&&wall.type===BIOMES.ice);
  if(name==='Voyager'){
   for(const y of [-30000,b.mouth+6500]){
    assert.equal(sample(y,riverHalfWidth(b,y)+145).type,BIOMES.temperate);
   }
  }
 }
});

test('warm valleys and the downstream terrain keep their underlying relief',()=>{
 for(const name of ['Aster','Voyager','Night','123']){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   for(const y of [-34000,...(b.glaciation?[]:[2*b.length,2.4*b.length+6000])]){
    const point=watershedDirection(b,-15000,y);
    assert.equal(relief(point,seed,primary),relief(point,seed,null));
   }
  }
 }
});

test('river head profiles fade out continuously through the former cutoff',()=>{
 for(const name of ['Aster','Voyager','Night','123']){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   for(const y of [2.52*b.length,2.4*b.length+2400]){
    const h=(station,dx)=>relief(watershedDirection(b,riverCenter(b,station)+dx,station),seed);
    for(let dx=-2000;dx<=2000;dx+=25){
     assert.ok(Math.abs(h(y+.001,dx)-h(y-.001,dx))<.02,JSON.stringify({name,id:b.id,y,dx}));
    }
   }
  }
 }
});
