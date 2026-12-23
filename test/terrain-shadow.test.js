import test from 'node:test';
import assert from 'node:assert/strict';
import {ridgeAnchor} from '../src/terrain-shadow.js';
import {dot,cross,unit} from '../src/world.js';

test('moving the terrain shadow map preserves the light-space texel grid',()=>{
 for(const z of [[.12,.8,-.4],[-.83,-.12,-.05],[.3,-.25,-.9]].map(v=>unit(v))){
  const x=unit(cross([0,1,0],z)),axes=[x,cross(z,x),z];
  for(let i=-40;i<=40;i++){
   const camera=[i*111,i*77,0],origin=ridgeAnchor(axes,camera);
   assert.deepEqual(ridgeAnchor(axes,[camera[0],camera[1],1000]),origin);
   for(const axis of axes){
    const shift=dot(axis,origin)/(14400/1024);
    assert.ok(Math.abs(shift-64*Math.round(shift/64))<1e-9);
    assert.ok(Math.abs(dot(axis,camera)-dot(axis,origin))<=450+1e-9);
   }
  }
 }
});
