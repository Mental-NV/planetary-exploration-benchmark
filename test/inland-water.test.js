import test from 'node:test';
import assert from 'node:assert/strict';
import {basinForSeed,basinBed,basinShape,localWaterLevel,riverCenter,riverHalfWidth,riverSurface} from '../src/inland-water.js';
import {landingFrame,localDirection,makeRing,relief} from '../src/landing.js';
import {RADIUS,scale,seedFromText} from '../src/world.js';
import {meshHeight} from '../src/ground.js';
import {relativeToWorld,worldToSite} from '../src/navigation.js';

const seed=seedFromText('Aster'),basin=basinForSeed(seed);
test('a seed fixes one basin and water line without altering remote land',()=>{
 assert.deepEqual(basinForSeed(seed),basin);
 assert.notDeepEqual(basinForSeed(seedFromText('Atlas')).d,basin.d);
 assert.equal(localWaterLevel(basin.d,basin),basin.level);
 assert.ok(basinBed(basin.d,basin,1200)<basin.level);
 const dry=localDirection(basin,0,basin.length*2);
 assert.equal(localWaterLevel(dry,basin),0);
 assert.equal(basinBed(dry,basin,1200),1200);
});
test('independent terrain frames reconstruct the same lake surface and dry control',()=>{
 const frames=[landingFrame(basin.d),landingFrame(localDirection(basin,7620,0))];
 for(const frame of frames){
  const datum=relief(frame.d,seed),rings=Array.from({length:15},(_,l)=>makeRing(frame,seed,l,15));
  for(const [x,y,wet] of [[4500,-500,true],[0,basin.length*1.9,false]]){
   const d=localDirection(basin,x,y);
   assert.equal(basinShape(d,basin)<1,wet);
   const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+basin.level));
   assert.equal(meshHeight(rings,u,v,6)<0,wet);
   if(wet){
    const world=relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v));
    assert.ok(Math.abs(Math.hypot(...world)-RADIUS-basin.level)<.35);
   }
  }
 }
});

test('the planet-fixed tributary meets the lake and drops downstream',()=>{
 for(const name of ['Aster','Atlas','Terra','Lumen','Gaia']){
  const b=basinForSeed(seedFromText(name));
  const mouth=b.length*.62,up=b.length*1.85,d=(y,offset=0)=>localDirection(b,riverCenter(b,y)+offset,y);
  assert.ok(basinShape(d(mouth),b)<1,name);
  assert.equal(localWaterLevel(d(mouth),b),b.level,name);
  assert.ok(localWaterLevel(d(up),b)>b.level+30,name);
  const mid=b.length*1.55;
  assert.ok(localWaterLevel(d(up),b)>localWaterLevel(d(mid),b),name);
  assert.ok(basinBed(d(up),b,1700)<localWaterLevel(d(up),b),name);
  assert.equal(localWaterLevel(d(up,riverHalfWidth(b,up)+120),b),0,name);
  assert.equal(localWaterLevel(d(b.length*2.52),b),0,name);
 }
});

test('the rendered tributary stays wet at a common world point after a patch change',()=>{
 const y=basin.length*1.65,x=riverCenter(basin,y),w=riverHalfWidth(basin,y);
 const level=riverSurface(basin,y);
 const offsets=[0,-w-950,w+950];
 const frames=[landingFrame(localDirection(basin,x+w+220,y)),landingFrame(localDirection(basin,x+w+7820,y))];
 const samples=frames.map(frame=>{
  const datum=relief(frame.d,seed),rings=Array.from({length:15},(_,l)=>makeRing(frame,seed,l,15));
  return offsets.map((o,i)=>{
   const d=localDirection(basin,x+o,y);
   const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+level));
   assert.equal(meshHeight(rings,u,v,6)<0,i===0);
   return Math.hypot(...relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v)))-RADIUS;
  });
 });
 for(const [center] of samples)assert.ok(Math.abs(center-level)<4,JSON.stringify({samples,level}));
 assert.ok(Math.abs(samples[0][0]-samples[1][0])<4,JSON.stringify(samples));
});
