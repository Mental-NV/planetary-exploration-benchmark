import test from 'node:test';
import assert from 'node:assert/strict';
import {makeGpuTimer} from '../src/gpu-timer.js';
test('GPU timer tolerates a browser without timing support',()=>{
 const t=makeGpuTimer({getExtension:()=>null});
 t.begin();t.end();t.clear();
 assert.deepEqual(t.stats(),{supported:false,samples:0,p50Ms:null,p95Ms:null});
});
test('timer polling never waits, drops disjoint samples, and keeps a bounded query pool',()=>{
 let active=0,disjoint=false,ready=false,created=0;
 const gl={
  QUERY_RESULT_AVAILABLE:11,QUERY_RESULT:12,
  getExtension:()=>({TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2}),
  getParameter:()=>disjoint,
  beginQuery(){assert.ok(!active);active++;},
  endQuery(){assert.equal(active,1);active--;},
  createQuery(){return ++created;},deleteQuery(){},
  getQueryParameter(q,k){if(k===11)return ready;assert.equal(ready,true);return q*2e6;}
 };
 const t=makeGpuTimer(gl,{stride:1,limit:2});
 for(let i=0;i<30;i++){t.begin();t.end();}
 assert.equal(t.stats().samples,0);assert.equal(created,2);
 ready=true;t.begin();t.end();
 assert.deepEqual(t.stats(),{supported:true,samples:2,p50Ms:2,p95Ms:4});
 disjoint=true;t.begin();t.end();
 assert.equal(t.stats().samples,0);assert.equal(active,0);
});
