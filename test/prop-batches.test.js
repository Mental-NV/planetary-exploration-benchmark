import test from 'node:test';
import assert from 'node:assert/strict';
import {packPropBatches} from '../src/props-renderer.js';
import {makePropMesh,shapes} from '../src/surface-props.js';
import {trees} from '../src/tree-mesh.js';

test('spatial batches preserve each preset instance set and bound all animated vertices',()=>{
 const instances=[
  [-260,0,16,7,.1,.8],[-2,63,4,12,.5,.45],[-4,-80,-12,8,.4,.1],
  [230,70,23,2,1,.6],[7,15,0,.5,2,.28],[7,20,0,1,2,.2],
  [350,-4,10,15,2.7,.49],[350,-4,10,15,2.7,.69]
 ];
 const tuples=a=>Array.from({length:a.length/6},(_,i)=>[...a.slice(i*6,i*6+6)]);
 const compare=a=>a.map(v=>JSON.stringify(v)).sort();
 const data=new Float32Array(instances.flat()), original=tuples(data);
 for(const kind of shapes){
  const {ordered,batches,lowCount,midCount}=packPropBatches(data,kind);
  const actual=tuples(ordered), low=kind==='grass'?.32:.48;
  assert.deepEqual(compare(actual),compare(original));
  assert.deepEqual(compare(actual.slice(0,lowCount)),compare(original.filter(a=>a[5]<low)));
  assert.deepEqual(compare(actual.slice(0,midCount)),compare(original.filter(a=>a[5]<.72)));
  const cuts=new Set([0,lowCount,midCount,actual.length]);
  const tree=trees.includes(kind);
  const mesh=tree?[...makePropMesh(kind),...makePropMesh(kind,true)]:makePropMesh(kind);
  let pos=0;
  for(const {offset,count,radius,center} of batches){
   assert.equal(offset,pos);pos+=count;cuts.delete(pos);
   for(const [x,y,z,len] of actual.slice(offset,pos)){
    for(let i=0;i<mesh.length;i+=9){
     const [vx,vy,vz]=mesh.slice(i,i+3);
     const wind=kind==='stone'?0:Math.hypot(.042,.023)*vz*vz*1.26*4*(tree?.21:1);
     const radial=tree?1.13*Math.hypot(vx,vy)+Math.hypot(.064*vz*vz,.045*vz):Math.hypot(vx,vy);
     const maxDistance=Math.hypot(x-center[0],y-center[1],z-center[2])+len*(Math.hypot(radial,vz)+wind);
     assert.ok(maxDistance<=radius);
    }
   }
  }
  assert.deepEqual([...cuts],[0]);
  assert.equal(pos,actual.length);
 }
});
