import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo,seedFromText} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {terrainSource} from '../src/refinement.js';
import {meshHeight,visibleBatch} from '../src/ground.js';

test('refined ring borders have matching vertices, positive areas and complete batches',()=>{
 const source=terrainSource(landingFrame(fromGeo(.21,1.52)),seedFromText('Voyager'),21,'high');
 let previous;
 const rings=[];
 for(let l=0;l<21;l++){
  const ring=source(l),{indices,data,batches}=ring;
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
});
test('conservative batch test culls fully hidden terrain only',()=>{
 const bounds={min:[-1,-1,-1],max:[1,1,1]};
 assert.ok(visibleBatch(bounds,[0,0,0],[[1,0,0]]));
 assert.equal(visibleBatch(bounds,[5,0,0],[[1,0,0]]),false);
});
