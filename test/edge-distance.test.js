import test from 'node:test';
import assert from 'node:assert/strict';
import {edgeDistance,extractEdges} from '../tooling/edge-distance.js';

test('surface masks separate shoreline from sky without wrapping rows',()=>{
 const sky=[0,0,0,255],water=[0,0,186,255],land=[186,0,0,255];
 const image=[sky,sky,sky,land,land,water,land,water,water].flat();
 assert.deepEqual(extractEdges(image,3,3),{shore:[5,7],horizon:[3,4,5]});
});

test('directed edge measurements include missing features and diagonal distances',()=>{
 const a=[0,1,2,3,4,44],b=[1,3];
 assert.equal(edgeDistance(a,b,10,5).max,Math.sqrt(17));
 assert.equal(edgeDistance(b,a,10,5).max,0);
 assert.equal(edgeDistance(a,[],10,5).max,null);
 const many=Array.from({length:20},(_,x)=>x);
 assert.equal(edgeDistance(many,many.slice(0,19),20,1).p95,0);
 assert.equal(edgeDistance(many,many.slice(0,19),20,1).max,1);
});
