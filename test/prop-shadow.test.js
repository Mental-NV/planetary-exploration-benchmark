import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTACT_SPAN,SHADOW_SPAN,SHADOW_SIZE,contactCasters,intersectsTile,shadowAxes,shadowTile} from '../src/prop-shadow.js';
import {dot,unit} from '../src/world.js';

test('contact axes track small sun movements while distant shadows can reuse their map',()=>{
 const first=[.6,0,.8],next=unit([.6,.0001,.8]);
 const a=shadowAxes(first,CONTACT_SPAN),b=shadowAxes(next,CONTACT_SPAN);
 assert.notDeepEqual(a,b);
 assert.ok(Math.abs(dot(next,b[2])+1)<1e-12);
 assert.deepEqual(shadowAxes(first,SHADOW_SPAN),shadowAxes(next,SHADOW_SPAN));
 assert.notDeepEqual(shadowAxes(first,SHADOW_SPAN),shadowAxes(unit([.6,.01,.8]),SHADOW_SPAN));
 for(const span of [CONTACT_SPAN,SHADOW_SPAN]){
  const axes=shadowAxes(next,span);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)
   assert.ok(Math.abs(dot(axes[i],axes[j])-Number(i===j))<1e-12);
 }
});

const axes=[[1,0,0],[0,1,0],[0,0,1]],zero=[0,0,0];
test('shadow tiles snap to whole texels and use the same light depth',()=>{
 for(const x of [-219.61,-18.54,-1.23,0,.42,1.33,18.55,231]){
  const eye=[x,3.54*x,5.6*x];
  const close=shadowTile(axes,eye,CONTACT_SPAN),far=shadowTile(axes,eye,SHADOW_SPAN);
  assert.equal(close[2],far[2]);
  for(const [center,span] of [[close,CONTACT_SPAN],[far,SHADOW_SPAN]]){
   const texel=2*span/SHADOW_SIZE;
   for(let i=0;i<2;i++){
    assert.ok(Number.isInteger(center[i]/texel));
    assert.ok(Math.abs(center[i]-eye[i])<=texel*16);
    // A fully faded footprint never samples the adjacent tile.
    assert.ok(span*.92+texel*17<span);
   }
  }
 }
 assert.deepEqual(shadowTile(axes,[1.3,0,0],SHADOW_SPAN),zero);
 assert.deepEqual(shadowTile(axes,[1.3,0,0],CONTACT_SPAN),[1,0,0]);
});

test('the contact pass preserves preset prefixes and root correction through culling',()=>{
 const group=(center,radius,offset,count)=>({center,radius,offset,count});
 const inside=[0,1,2,1,2,.07,0],edge=[10,1,2,1,2,.13,-.7];
 const first={packed:new Float32Array([...inside,35,3,2,1,2,.4,0,...edge,0,1,2,1,2,.8,0]),
  groups:[group([15,1,2],29,0,3),group([0,1,2],3,3,1)]};
 const second={packed:new Float32Array(inside),groups:[group([0,1,2],4,0,1)]};
 const {ranges,data}=contactCasters([first,second],axes,zero,item=>item===first?3:1);
 assert.deepEqual(data,new Float32Array([...inside,...edge,...inside]));
 assert.deepEqual(ranges.get(first),[{offset:0,count:2}]);
 assert.deepEqual(ranges.get(second),[{offset:2,count:1}]);
 assert.equal(intersectsTile(group([0,0,86],2),axes,zero,8),true);
 assert.equal(intersectsTile(group([0,0,166],2),axes,zero,8),false);
 assert.equal(intersectsTile(group([0,15,0],1),axes,zero,8),false);
});
