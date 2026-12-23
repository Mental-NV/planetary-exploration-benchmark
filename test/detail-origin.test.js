import {test} from 'node:test';
import assert from 'node:assert/strict';
import {detailOrigin,DETAIL_BLOCK,soilOrigin} from '../src/detail-origin.js';
import {RADIUS,scale,unit} from '../src/world.js';

test('terrain sampling coordinates preserve sign and precision around the whole globe',()=>{
 for(const camera of [[1,-.00015,.34],[-.65,-.87,-.35],[0,0,0],[.45,1.03,-.33]]){
  const {block,offset}=detailOrigin(camera);
  for(let i=0;i<3;i++){
   assert.ok(Number.isInteger(block[i]));
   assert.ok(offset[i]>=0&&offset[i]<DETAIL_BLOCK);
   assert.ok(Math.abs(block[i]*DETAIL_BLOCK+offset[i]-camera[i]*RADIUS)<1e-8);
  }
 }
});

test('world lattice neighbors stay identical when the camera crosses a block edge',()=>{
 const cellSizes=[.0078125,.03125,.0625,.125,.25,4,32,512];
 for(const edge of [2*DETAIL_BLOCK,-350*DETAIL_BLOCK,415*DETAIL_BLOCK]){
  const world=edge+.385;
  for(const anchor of [edge-.125,edge+.125]){
   const camera=anchor/RADIUS;
   const {block,offset}=detailOrigin([camera,0,0]);
   // The relative position and origin must use the same rounded camera.
   const relative=world-camera*RADIUS;
   for(const cell of cellSizes){
    assert.equal(DETAIL_BLOCK%cell,0);
    const local=(offset[0]+relative)/cell;
    assert.equal(Math.floor(local)+block[0]*(DETAIL_BLOCK/cell),Math.floor(world/cell));
    assert.ok(Math.abs((local-Math.floor(local))-(world/cell-Math.floor(world/cell)))<1e-8);
    const shaderOffset=Math.fround(Math.fround(offset[0])+Math.fround(relative));
    assert.ok(Math.abs(shaderOffset+block[0]*DETAIL_BLOCK-world)<.001);
   }
  }
 }
});

test('soil cells keep their phase across a change in elevation and the nearest 64 m origin',()=>{
 for(const sign of [-1,1]){
  const edge=sign*(63000*64+32);
  const target=unit([edge+.38,0,Math.sqrt(RADIUS**2-(edge+.38)**2)]);
  const point=scale(target,RADIUS),anchors=[];
  for(const [delta,altitude] of [[-.125,3941],[.125,3941.055]]){
   const x=edge+delta;
   const direction=[x/RADIUS,0,Math.sqrt(1-(x/RADIUS)**2)];
   const {anchor,offset}=soilOrigin(scale(direction,1+altitude/RADIUS));
   anchors.push(anchor[0]);
   for(let j=0;j<3;j++){
    assert.ok(Math.abs(offset[j])<=32);
    const relative=point[j]-direction[j]*RADIUS;
    const local=Math.fround(Math.fround(offset[j])+Math.fround(relative));
    for(const frequency of [4,16,64,128]){
     const cell=anchor[j]*frequency;
     assert.equal(cell,cell|0);
     assert.ok(Math.abs((cell+local*frequency)/frequency-point[j])<.000005);
    }
   }
  }
  assert.equal(anchors[1]-anchors[0],64);
 }
});
