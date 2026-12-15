import test from 'node:test';
import assert from 'node:assert/strict';
import {swapGapOverlap} from '../tooling/stream-gap.mjs';

test('swap overlap includes both sides of the first draw entry',()=>{
 const swaps=[{start:20,propsDone:29,done:150}];
 assert.equal(swapGapOverlap(0,30,swaps),10);
 assert.equal(swapGapOverlap(30,160,swaps),120);
 assert.equal(swapGapOverlap(160,176,swaps),0);
});
test('separate swaps can overlap one gap; touching edges do not count',()=>{
 const swaps=[{start:10,done:20},{start:25,done:32}];
 assert.equal(swapGapOverlap(17,27,swaps),5);
 assert.equal(swapGapOverlap(20,25,swaps),0);
 assert.equal(swapGapOverlap(10,10,swaps),0);
});
