import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOMES,biomeClimate,classifyBiome} from '../src/biomes.js';
import {basinForSeed,glacierCenter,glacierCover,localWaterLevel,riverCenter,riverHalfWidth,riverSurface,watershedDirection} from '../src/inland-water.js';
import {landingFrame,makeRing,relief,ringIndex,RING_STRIDE} from '../src/landing.js';
import {seedFromText} from '../src/world.js';

test('feeder streams narrow upstream and drain continuously from the ice margin or spring',()=>{
 for(const name of ['Aster','Voyager','Night','123']){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   const head=2.4*b.length+b.glaciation*b.terminus;
   const at=(y,dx=0)=>watershedDirection(b,riverCenter(b,y)+dx,y);
   assert.ok(riverHalfWidth(b,head)<150);
   assert.ok(riverHalfWidth(b,1.85*b.length)>900);
   if(b.glaciation===1)assert.ok(Math.abs(riverCenter(b,head)-glacierCenter(b,b.terminus))<.01);
   assert.equal(localWaterLevel(at(head+1),primary),0);
   let previous=Infinity;
   for(let y=head-1;y>1.85*b.length;y-=10){
    const d=at(y),h=localWaterLevel(d,primary),w=riverHalfWidth(b,y);
    assert.ok(h>0&&h<=previous&&relief(d,seed)<h,JSON.stringify({name,id:b.id,y,h}));
    assert.equal(glacierCover(d,primary),0);
    assert.ok(Math.abs(h-riverSurface(b,y))<1e-6);
    for(const side of [-1,1]){
     assert.equal(localWaterLevel(at(y,side*(w+1)),primary),0);
     if(y<head-150)assert.ok(localWaterLevel(at(y,side*(w-1)),primary)>0);
    }
    previous=h;
   }
  }
 }
});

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

test('glacier tongues widen toward the cirque, stay above open water and retreat in warmer basins',()=>{
 const voy=basinForSeed(seedFromText('Voyager')),cold=basinForSeed(seedFromText('123'));
 assert.ok(voy.terminus>cold.terminus+1000);
 for(const b of [voy,cold]){
  const at=(s,dx=0)=>watershedDirection(b,glacierCenter(b,s)+dx,2.4*b.length+s);
  assert.equal(glacierCover(at(0),b),0);
  assert.equal(glacierCover(at(b.terminus-1),b),0);
  assert.equal(glacierCover(at(7500),b),0);
  let low=0,high=0;
  for(let ds=0;ds<=6000;ds+=50){
   const s=b.terminus+ds;
   for(let dx=-2700;dx<=2700;dx+=100){
    const d=at(s,dx),ice=glacierCover(d,b);
    if(!ice)continue;
    assert.equal(localWaterLevel(d,b),0);
    if(ds===550)low++;
    if(ds===3000)high++;
   }
  }
  assert.ok(high>low&&low>0);
  for(let s=b.terminus+900;s<5400;s+=100){
   const d=at(s),h=relief(d,b.seed);
   const {temperature,moisture,ice}=biomeClimate(d,h,b.seed);
   assert.ok(ice>.99);
   assert.equal(classifyBiome(h,temperature,moisture),BIOMES.ice);
  }
 }
 const warm=basinForSeed(seedFromText('Aster'));
 assert.equal(glacierCover(watershedDirection(warm,glacierCenter(warm,3300),warm.length*2.4+3300),warm),0);
});

test('ice normals follow the slope of the glacier on both sides of the highland cutoff',()=>{
 for(const name of ['123','Voyager']){
  const seed=seedFromText(name),b=basinForSeed(seed),s=b.terminus+1010;
  const d=watershedDirection(b,glacierCenter(b,s),2.4*b.length+s);
  assert.ok(glacierCover(d,b)>.99);
  assert.equal(relief(d,seed)>1780,name==='Voyager');
  const {data}=makeRing(landingFrame(d),seed,0);
  const vertex=(i,j)=>ringIndex(i,j,0)*RING_STRIDE;
  const center=vertex(0,0);
  const [x,y,z]=data.slice(center+7,center+10);
  assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-6&&z>0);
  // The normals should be perpendicular to both 16 m contour cuts.
  const height=(i,j)=>data[vertex(i,j)+2];
  assert.ok(Math.abs(16*x+z*(height(8,0)-height(-8,0)))<.001);
  assert.ok(Math.abs(16*y+z*(height(0,8)-height(0,-8)))<.001);
 }
});

test('river head profiles fade out continuously through the former cutoff',()=>{
 for(const name of ['Aster','Voyager','Night','123']){
  const seed=seedFromText(name),primary=basinForSeed(seed);
  for(const b of [primary,primary.secondary]){
   for(const y of [2.52*b.length,2.4*b.length+2400,2.4*b.length+b.glaciation*b.terminus+1200]){
    const h=(station,dx)=>relief(watershedDirection(b,riverCenter(b,station)+dx,station),seed);
    for(let dx=-2000;dx<=2000;dx+=25){
     assert.ok(Math.abs(h(y+.001,dx)-h(y-.001,dx))<.02,JSON.stringify({name,id:b.id,y,dx}));
    }
   }
  }
 }
});
