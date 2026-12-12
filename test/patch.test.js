import test from 'node:test';
import assert from 'node:assert/strict';
import {direction,makePatch,vertexWorld} from '../src/patch.js';
const delta=(a,b)=>Math.hypot(...a.map((v,n)=>v-b[n]));
test('neighboring faces use identical spherical seam samples',()=>{
 for(let z=-1;z<=1;z+=.125)assert.equal(delta(direction(0,-1,z),direction(4,1,z)),0);
});
test('adjacent near-surface tiles reconstruct the same edge',()=>{
 const options={face:4,level:14,y:8272,seed:123,segments:16};
 const a=makePatch({...options,x:8300}),b=makePatch({...options,x:8301});
 for(let j=0;j<=16;j++)assert.ok(delta(vertexWorld(a,16,j),vertexWorld(b,0,j))<.0002);
});
test('fine and coarse coincident edge points agree before stitching',()=>{
 const common={face:4,seed:123,segments:16};
 const coarse=makePatch({...common,level:13,x:4150,y:4136});
 const fine=makePatch({...common,level:14,x:8302,y:8272});
 for(let j=0;j<=8;j++)assert.ok(delta(vertexWorld(coarse,16,j),vertexWorld(fine,0,2*j))<.0002);
});
