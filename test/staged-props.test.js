import assert from 'node:assert/strict';
import test from 'node:test';
import {fromGeo,seedFromText} from '../src/world.js';
import {landingFrame,landingPoint,makeRingSource} from '../src/landing.js';
import {meshHeight} from '../src/ground.js';
import {scatterSurface,makePropCellCache,STAGED_PROPS_MAX_OFFSET} from '../src/surface-props.js';
const sites=[['Aster',.31,.53],['Voyager',.21,1.52],['Atlas',1.41,Math.PI-.000002],['Aster',-.66,-2.35]];
const m=STAGED_PROPS_MAX_OFFSET,d=m/Math.SQRT2;
const offsets=[[0,0],[m,0],[-m,0],[0,m],[0,-m],[d,d],[-d,-d]];
// Root of any visible instance is within its clipping radius plus its
// largest mesh/wind displacement. All shadow casters are inside these
// bounds as well on the current ±160 m light-space cube.
const visible={grass:132,flower:131,shrub:134,reed:133,deadfall:136,stone:405,
 conifer:1460,pine:1460,palm:1460,broadleaf:1460,youngFir:380,youngBroadleaf:380};
test('staged props preserve the visible and shadow-casting geometry inside the safe walking offset',()=>{
for(const [word,lat,lon] of sites){
 const seed=seedFromText(word),frame=landingFrame(landingPoint(fromGeo(lat,lon),seed));
 const source=makeRingSource(frame,seed),rings=Array.from({length:21},(_,l)=>source(l));
 const height=(x,y)=>meshHeight(rings,x,y);
 const cache=makePropCellCache(),staged=scatterSurface(frame,seed,height,[0,0],undefined,cache);
 function inside(values,[x,y],radius){
  const out=[];
  for(let i=0;i<values.length;i+=6)
   if(Math.hypot(values[i]-x,values[i+1]-y)<=radius)out.push(Array.from(values.subarray(i,i+6)).join(','));
  return out.sort();
 }
 for(const anchor of offsets){
  const exact=scatterSurface(frame,seed,height,anchor,undefined,cache);
  for(const k of Object.keys(staged)){
   assert.ok(visible[k]>0,k);
   assert.deepEqual(inside(staged[k],anchor,visible[k]),inside(exact[k],anchor,visible[k]),JSON.stringify({word,lat,lon,k,anchor}));
  }
 }
}
});
