import test from 'node:test';
import assert from 'node:assert/strict';
import {segmentClearsTerrain,safeStride} from '../src/terrain-sweep.js';
import {landingFrame,localDirection,RING_STRIDE} from '../src/landing.js';
import {meshHeight} from '../src/ground.js';
import {terrainSource} from '../src/refinement.js';
import {findMountainVista} from '../src/destinations.js';
import {sunAtHour} from '../src/tour.js';
import {fromGeo,seedFromText} from '../src/world.js';

function ridge(height,delta=0){
 const data=new Float32Array(6*RING_STRIDE);
 for(let i=0;i<6;i++)data.set([i%3-1,Math.floor(i/3),i%3===1?height:0,i%3===1?delta:0],i*RING_STRIDE);
 return [{data,indices:[0,1,3,1,4,3,1,2,4,2,5,4],transition:delta!==0}];
}
test('sweep catches an interior peak, a shared edge and a vertex in both directions',()=>{
 for(const y of [0,.5,1]){
  const a={x:-1,y,z:2,weight:0},b={x:1,y,z:2,weight:0};
  for(const [from,to] of [[a,b],[b,a]]){
   assert.ok(!segmentClearsTerrain(ridge(2.2),from,to,0));
   assert.ok(segmentClearsTerrain(ridge(1.95),from,to,0));
   assert.ok(segmentClearsTerrain(ridge(2.2),from,{...to,z:3},0));
  }
 }
 assert.ok(segmentClearsTerrain(ridge(100),{x:-1,y:1.01,z:2},{x:1,y:1.01,z:2},0));
});

test('sweep bounds both surfaces during a terrain replacement',()=>{
 const a={x:-1,y:.3,z:2,weight:1},b={x:1,y:.6,z:2};
 assert.ok(!segmentClearsTerrain(ridge(1,1.3),a,b,0));
 assert.ok(!segmentClearsTerrain(ridge(2.4,-1.3),a,b,0));
 assert.ok(segmentClearsTerrain(ridge(1,1.3),{...a,weight:.5},b,.25));
});

test('a boosted eye crosses a generated ridge without tunneling or stalling',()=>{
 const seed=seedFromText('123');
 const anchor=landingFrame(findMountainVista(fromGeo(.31,.53),sunAtHour(12),seed).direction);
 const site=landingFrame(localDirection(anchor,-9800,-1800));
 const source=terrainSource(site,seed,21,'high');
 const rings=Array.from({length:8},(_,l)=>source(l));
 const h=(x,y)=>meshHeight(rings,x,y);
 const pose=x=>({x,y:46,z:h(x,46)+2,weight:0});
 for(const sign of [-1,1]){
  let start=pose(-12-sign*2.415);
  const target=pose(-12+sign*2.415);
  assert.ok(!segmentClearsTerrain(rings,start,target,0));
  for(let i=0;i<4;i++){
   const step=safeStride(rings,start,start.x+sign*4.83,46,2,0,h);
   assert.ok(sign*(step.x-start.x)>0);
   const end=pose(step.x);
   for(let j=0;j<=1000;j++){
    const t=j/1000;
    const clearance=start.z+(end.z-start.z)*t-h(start.x+(end.x-start.x)*t,46);
    assert.ok(clearance>=.009);
   }
   start=end;
  }
  assert.ok(sign*(start.x-target.x)>0);
 }
});
