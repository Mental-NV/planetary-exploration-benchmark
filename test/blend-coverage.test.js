import test from 'node:test';
import assert from 'node:assert/strict';
import {blendCoverage} from '../tooling/blend-coverage.mjs';

const samples=(altitudes,phase)=>altitudes.map(([ms,alt])=>({ms,alt,phase}));
test('a direct jump over the entire blend is not covered',()=>{
 const r=blendCoverage(samples([[0,50000],[1700,2000]],'descent'),'descent');
 assert.equal(r.inBandCallbacks,0);
 assert.equal(r.bracketed,true);
 assert.deepEqual(r.longestOverlappingGap,{ms:1700,fromAltitude:50000,toAltitude:2000});
 assert.match(r.visualStatus,/^inconclusive/);
});
test('entry and exit gap count even when the larger gap begins outside the blend',()=>{
 const r=blendCoverage(samples([[0,1],[900,1000],[1300,5000],[1320,8000],[1520,17000]],'ascent'),'ascent');
 assert.equal(r.inBandCallbacks,2);
 assert.equal(r.bracketed,true);
 assert.equal(r.longestOverlappingGap.ms,400);
 assert.equal(r.visualStatus,'inconclusive: sparse callbacks');
});
test('exact boundaries are sampled but unbracketed coverage cannot pass',()=>{
 const r=blendCoverage(samples([[0,4200],[50,12000],[99,16000]],'ascent'),'ascent');
 assert.equal(r.inBandCallbacks,3);
 assert.equal(r.bracketed,false);
 assert.equal(r.longestOverlappingGap.ms,50);
 assert.match(r.visualStatus,/^inconclusive/);
});
test('dense callbacks alone do not verify what the recording shows',()=>{
 const r=blendCoverage(samples([[0,4100],[50,4300],[100,8000],[150,13000],[200,16100]],'ascent'),'ascent');
 assert.equal(r.visualStatus,'unverified: inspect motion evidence');
});
