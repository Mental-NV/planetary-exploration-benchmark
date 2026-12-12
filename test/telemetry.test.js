import test from 'node:test';
import assert from 'node:assert/strict';
import {RADIUS} from '../src/world.js';
import {localSolarTime,localClock,densityRatio,frameVelocity} from '../src/telemetry.js';
test('solar telemetry holds noon at the subsolar meridian and wraps midnight',()=>{
 assert.equal(localSolarTime([1,0,0],[1,0,0]),12);
 assert.equal(localSolarTime([-1,0,0],[1,0,0]),0);
 assert.equal(localClock(localSolarTime([0,0,1],[1,0,0])),'18:00');
 assert.equal(localClock(23.999),'00:00');
});
test('density and camera speed use normalized planet units',()=>{
 assert.ok(Math.abs(densityRatio([1+8500/RADIUS,0,0])-Math.E**-1)<1e-8);
 assert.ok(Math.abs(frameVelocity([1,0,0],[1+10/RADIUS,0,0],.5)-20)<1e-7);
 assert.equal(frameVelocity(null,[1,0,0],0),0);
});
