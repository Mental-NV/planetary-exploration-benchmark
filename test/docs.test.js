import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDocs,scorecard} from '../tooling/docs.mjs';

test('generated scorecard and tool catalog are current and local links resolve',()=>{
 buildDocs(true);
});

test('the scorecard covers the spec and cannot pass an incomplete parent',()=>{
 const data=JSON.parse(readFileSync('docs/criteria.json','utf8'));
 data.checks.V2.status='Pass';
 data.checks.V2a.status='Partial';
 assert.throws(()=>scorecard(data),/V2 has open checks/);
 data.checks.V2.status='Partial';
 data.checks.V2b.status='Fail';
 assert.throws(()=>scorecard(data),/V2 has a failed check/);
 data.checks.V2.status='Fail';
 data.checks.P1.status='Pass';
 data.performance.High='Unverified';
 assert.throws(()=>scorecard(data),/P1 has open checks/);
 delete data.checks.C2;
 assert.throws(()=>scorecard(data),/Criteria must match/);
});
