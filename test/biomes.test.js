import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOMES,biomeClimate,classifyBiome} from '../src/biomes.js';

test('seeded climate distinguishes poles, altitude and moisture',()=>{
 const seed=42,at=(d,h)=>biomeClimate(d,h,seed);
 assert.ok(at([1,0,0],1000).temperature>at([0,1,0],1000).temperature);
 assert.ok(at([1,0,0],30).temperature>at([1,0,0],5000).temperature);
 assert.notEqual(at([1,0,0],0).moisture,at([0,0,1],0).moisture);
 assert.deepEqual(at([1,0,0],1000),at([1,0,0],1000));
});
test('surface conditions cover eight land biomes and ocean',()=>{
 for(const [alt,temp,moist,key] of [
 [-1,.6,.4,'sea'],[100,.1,.4,'ice'],[100,.23,.5,'tundra'],
 [20,.4,.8,'coast'],[3200,.54,.4,'alpine'],[100,.79,.25,'desert'],
 [500,.79,.62,'tropical'],[900,.57,.52,'temperate'],[800,.6,.45,'grass']
 ])assert.equal(classifyBiome(alt,temp,moist),BIOMES[key]);
});
