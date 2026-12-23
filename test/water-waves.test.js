import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RADIUS} from '../src/world.js';
import {SWELL_VECTORS,swellHeight,swellPhases,WATER_WAVE_VECTORS,waterWavePhases} from '../src/water-waves.js';

for(const [name,vectors,phases] of [['ripples',WATER_WAVE_VECTORS,waterWavePhases],['swell',SWELL_VECTORS,swellPhases]])
test(name+' retain planet-fixed phase across camera origins',()=>{
 for(const point of [[-4923301,281661,4030677],[2300000,-4900000,-3400000]]){
  for(const seconds of [0,35,12600]){
   const evaluate=offset=>{
    const origin=point.map((v,i)=>v+offset[i]);
    return phases(origin.map(v=>v/RADIUS),seconds).map((phase,i)=>{
     const relative=offset.reduce((sum,v,j)=>sum-v*vectors[3*i+j],0);
     return Math.sin(phase+relative);
    });
   };
   const a=evaluate([0,0,0]);
   for(const offset of [[.03,-.15,2],[120,180,0],[-3100,-900,.4]])
    evaluate(offset).forEach((v,i)=>assert.ok(Math.abs(v-a[i])<1e-8));
  }
 }
});

test('swell mesh stays in deep water below the flight cutoff',()=>{
 for(const line of [-150,-118,-24,-2,0,1800])assert.equal(swellHeight(2,line,3),0);
 for(const eye of [-1,0,1,120,1300])assert.equal(swellHeight(eye,-800,3),0);
 assert.equal(swellHeight(2,-800,0),0);
 assert.equal(swellHeight(2,-800,3),3.96);
 for(const line of [-151,-180,-220,-309])
  assert.ok(swellHeight(2,line,1)>0&&swellHeight(2,line,1)<1.32);
});
