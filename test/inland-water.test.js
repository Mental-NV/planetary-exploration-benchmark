import test from 'node:test';
import assert from 'node:assert/strict';
import {basinForSeed,basinBed,basinShape,localWaterLevel} from '../src/inland-water.js';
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
