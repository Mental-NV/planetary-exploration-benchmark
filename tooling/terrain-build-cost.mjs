import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {makeRingSource,landingFrame} from '../src/landing.js';
import {fromGeo,seedFromText} from '../src/world.js';

const baseline=process.env.PLANET_BASE_CHECKOUT;
if(!baseline)throw Error('Set PLANET_BASE_CHECKOUT to a checkout of the baseline.');
const {makeRing:old}=await import(pathToFileURL(resolve(baseline,'src/landing.js')).href);
const seed=seedFromText('Aster');
const profiles=[['mid-latitude',.31,.53],['highland',.21,1.52],['far shore',-.15,1.9]];
for(const [label,lat,lon] of profiles){
 const frame=landingFrame(fromGeo(lat,lon));
 const build=(cached)=>{
  const src=cached?makeRingSource(frame,seed):level=>old(frame,seed,level);
  return Array.from({length:21},(_,l)=>src(l));
 };
 const one=build(false),two=build(true);
 assert.deepEqual(one,two,label+' must preserve all mesh data and indices');
 const ms=[[],[]],cpu=[[],[]];
 for(const c of [0,1,1,0,1,0,0,1,1,0,0,1,0,1,1,0,1,0,0,1]){
  const u=process.cpuUsage(),t=performance.now();build(c);ms[c].push(performance.now()-t);
  const elapsed=process.cpuUsage(u);cpu[c].push((elapsed.user+elapsed.system)/1000);
 }
 const median=values=>{const a=[...values].sort((x,y)=>x-y);return (a[4]+a[5])/2;};
 const medians=ms.map(median),cpuMedians=cpu.map(median);
 console.log(JSON.stringify({label,medians,cpuMedians,ratio:medians[1]/medians[0],samples:ms,cpuSamples:cpu}));
}
