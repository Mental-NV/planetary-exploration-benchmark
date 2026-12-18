import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RADIUS} from '../src/world.js';
import {WATER_WAVE_VECTORS,waterWavePhases} from '../src/water-waves.js';

test('near-water phase retains its planet-fixed value across camera origins',()=>{
 for(const point of [[-4923301,281661,4030677],[2300000,-4900000,-3400000]]){
  for(const seconds of [0,35,12600]){
   const evaluate=offset=>{
    const origin=point.map((v,i)=>v+offset[i]);
    return waterWavePhases(origin.map(v=>v/RADIUS),seconds).map((phase,i)=>{
     const relative=offset.reduce((sum,v,j)=>sum-v*WATER_WAVE_VECTORS[3*i+j],0);
     return Math.sin(phase+relative);
    });
   };
   const a=evaluate([0,0,0]);
   for(const offset of [[.03,-.15,2],[120,180,0],[-3100,-900,.4]])
    evaluate(offset).forEach((v,i)=>assert.ok(Math.abs(v-a[i])<1e-8));
  }
 }
});
