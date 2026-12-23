import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo,seedFromText} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {terrainSource} from '../src/refinement.js';
import {meshHeight,visibleBatch} from '../src/ground.js';

const crest={forward:[0,-1,0],eye:240,focal:1371,diagonal:1.28};
for(const [quality,lat,lon,first,view] of [
 ['high',.21,1.52,3],['low',.766736,.84918,3],['low',.21,1.52,4],['low',-1.2,1,11],
 ['low',.21,1.52,4,crest],['high',.21,1.52,3,crest]
])
test(quality+(view?' ridge':'')+' rings from level '+first+' have matching borders, positive areas and complete batches',()=>{
 const frame=landingFrame(fromGeo(lat,lon)),seed=seedFromText('Voyager');
 const source=terrainSource(frame,seed,21,quality,view);
 let previous;
 const rings=[];
 for(let l=0;l<21;l++){
  const ring=source(l),{indices,data,batches}=ring;
  assert.equal(!!ring.tree,l>=first);
  rings.push(ring);
  const radius=8*2**l;
  const inner=new Map(),outer=new Map();
  for(let j=0;j<indices.length;j+=3){
   const a=10*indices[j],b=10*indices[j+1],c=10*indices[j+2];
   const area=(data[b]-data[a])*(data[c+1]-data[a+1])-(data[c]-data[a])*(data[b+1]-data[a+1]);
   assert.ok(area>0,'inverted triangle at level '+l);
   for(const i of [a,b,c]){
    const x=data[i+3],y=data[i+4],r=Math.max(Math.abs(x),Math.abs(y));
    if(r===radius||r===radius/2)(r===radius?outer:inner).set([x,y].join(),data[i+2]);
   }
  }
  if(previous)assert.deepEqual(inner,previous,'join '+l);
  previous=outer;
  if(batches)assert.equal(batches.reduce((n,g)=>n+g.count,0),indices.length);
 }
 for(let y=-8192;y<8192;y+=13){
  assert.ok(Number.isFinite(meshHeight(rings,1024,y)));
  assert.notEqual(meshHeight(rings,1024,y),0);
 }
 if(view){
  const distant=terrainSource(frame,seed,21,quality,{...view,eye:4000});
  assert.equal(rings[3].indices.length,distant(3).indices.length);
  assert.ok([9,10,11,12].some(l=>rings[l].indices.length>distant(l).indices.length));
  for(const {data,indices} of rings.slice(7,16)){
   const used=new Uint8Array(data.length/10);
   for(const i of indices)used[i]=1;
   assert.ok(used.every(Boolean),'unused skyline samples reached the mesh');
  }
  // Low has no extra direction-specific splits below the limb rings.
  if(quality==='low'){
   for(const forward of [[0,1,0],[1,0,0],[0,0,-1]]){
    const turned=terrainSource(frame,seed,21,quality,{...view,forward});
    for(const level of [9,10,11]){
     const {data,indices}=turned(level);
     assert.deepEqual(indices,rings[level].indices);
     assert.deepEqual(data,rings[level].data);
    }
   }
  }
 }
});
test('conservative batch test culls fully hidden terrain only',()=>{
 const bounds={min:[-1,-1,-1],max:[1,1,1]};
 assert.ok(visibleBatch(bounds,[0,0,0],[[1,0,0]]));
 assert.equal(visibleBatch(bounds,[5,0,0],[[1,0,0]]),false);
 assert.ok(visibleBatch(bounds,[5,0,0],[[1,0,0]],6));
});

import {stageTransition,replacementField,TRANSITION_RING} from '../src/terrain-transition.js';
import {localDirection} from '../src/landing.js';

test('a root or collision sample follows the same interpolated displaced triangles',()=>{
 const seed=seedFromText('Voyager'),before=landingFrame(fromGeo(.21,1.52));
 const after=landingFrame(localDirection(before,36,0));
 const make=frame=>{
  const source=terrainSource(frame,seed,21,'high');
  return Array.from({length:TRANSITION_RING+2},(_,i)=>source(i));
 };
 const prior=make(before),rings=make(after);
 const field=replacementField(before,after,seed,(x,y)=>meshHeight(prior,x,y));
 assert.equal(Math.abs(field(0,0,0,-1)),0);
 assert.equal(Math.abs(field(8*2**TRANSITION_RING,0,0,12)),0);
 const constant=replacementField(before,before,seed,()=>.75);
 assert.ok(Math.abs(constant(1430,0,0,12)-.75)<1e-8);
 assert.ok(constant(1750,0,0,12)>.1&&constant(1750,0,0,12)<.65);
 for(const r of rings.slice(0,TRANSITION_RING+1))stageTransition(r,field);
 const displaced=structuredClone(rings);
 for(const r of displaced.slice(0,TRANSITION_RING+1))for(let i=0;i<r.data.length;i+=10)r.data[i+2]+=.63*r.data[i+3];
 let changed=false;
 for(let x=-2100;x<2100;x+=5.34){
  const h=meshHeight(rings,x,-4),delta=meshHeight(rings,x,-4,3);
  changed||=Math.abs(delta)>.001;
  assert.ok(Math.abs(meshHeight(displaced,x,-4)-h-.63*delta)<.0001);
 }
 assert.ok(changed);
});
