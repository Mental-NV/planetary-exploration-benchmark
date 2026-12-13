import {test} from 'node:test';
import assert from 'node:assert/strict';
import {detailOrigin,DETAIL_BLOCK} from '../src/detail-origin.js';
import {RADIUS} from '../src/world.js';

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
 const cellSizes=[.25,4,32,512];
 for(const edge of [2*DETAIL_BLOCK,-350*DETAIL_BLOCK,415*DETAIL_BLOCK]){
  const world=edge+.385;
  for(const anchor of [edge-.125,edge+.125]){
   const {block,offset}=detailOrigin([anchor/RADIUS,0,0]);
   for(const cell of cellSizes){
    assert.equal(DETAIL_BLOCK%cell,0);
    const local=(offset[0]+world-anchor)/cell;
    assert.equal(Math.floor(local)+block[0]*(DETAIL_BLOCK/cell),Math.floor(world/cell));
    assert.ok(Math.abs((local-Math.floor(local))-(world/cell-Math.floor(world/cell)))<1e-8);
   }
  }
 }
});
