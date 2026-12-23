import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flightCadence} from '../tooling/flight-cadence.mjs';

const sample=(ms,phase='descent',alt=5000)=>({ms,phase,alt});
test('motion cadence excludes the idle pause between phases and counts strict thresholds',()=>{
 const samples=[sample(0),sample(33.3),sample(66.7),sample(116.7),sample(216.7),
  sample(400,'idle'),sample(1000,'ascent'),sample(1101,'ascent')];
 assert.deepEqual(flightCadence(samples),{frames:7,intervals:5,p50Ms:50,p95Ms:101,p99Ms:101,maxMs:101,
  over33ms:4,over50ms:2,over100ms:1});
 assert.equal(flightCadence(samples,'descent').maxMs,100);
 assert.equal(flightCadence(samples,'ascent').intervals,1);
});
test('excluded altitude ranges and phase changes do not create an interval',()=>{
 const samples=[sample(0),sample(200,'descent',16001),sample(400),sample(600,'ascent')];
 const band=flightCadence(samples,null,4200,16000);
 assert.equal(band.frames,3);assert.equal(band.intervals,0);
 assert.equal(band.maxMs,null);assert.equal(band.p99Ms,null);
});
