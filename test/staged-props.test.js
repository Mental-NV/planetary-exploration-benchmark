import assert from 'node:assert/strict';
import test from 'node:test';
import {fromGeo,seedFromText} from '../src/world.js';
import {landingFrame,landingPoint,makeRingSource,localDirection} from '../src/landing.js';
import {meshHeight} from '../src/ground.js';
import {scatterSurface,rebaseSurface,makePropCellCache,propBands,preloadAltitude,STAGED_PROPS_MAX_OFFSET} from '../src/surface-props.js';
const sites=[['Aster',.31,.53],['Voyager',.21,1.52],['Atlas',1.41,Math.PI-.000002],['Aster',-.66,-2.35]];
const m=STAGED_PROPS_MAX_OFFSET,d=m/Math.SQRT2;
const offsets=[[0,0],[m,0],[-m,0],[0,m],[0,-m],[d,d],[-d,-d]];
// Root of any visible instance is within its clipping radius plus its
// largest mesh/wind displacement. All shadow casters are inside these
// bounds as well on the current ±160 m light-space cube.
const visible={grass:132,flower:131,shrub:134,reed:133,deadfall:136,stone:405,riverRock:405,
 conifer:1460,pine:1460,windPine:1460,palm:1460,broadleaf:1460,youngFir:380,youngBroadleaf:380};
function inside(values,[x,y],radius){
 const out=[];
 for(let i=0;i<values.length;i+=6)
  if(Math.hypot(values[i]-x,values[i+1]-y)<=radius)out.push(Array.from(values.subarray(i,i+6)).join(','));
 return out.sort();
}
test('staged props preserve the visible and shadow-casting geometry inside the safe walking offset',()=>{
for(const [word,lat,lon] of sites){
 const seed=seedFromText(word),frame=landingFrame(landingPoint(fromGeo(lat,lon),seed));
 const source=makeRingSource(frame,seed),rings=Array.from({length:21},(_,l)=>source(l));
 const height=(x,y)=>meshHeight(rings,x,y);
 const cache=makePropCellCache(),staged=scatterSurface(frame,seed,height,[0,0],undefined,cache);
 for(const anchor of offsets){
  const exact=scatterSurface(frame,seed,height,anchor,undefined,cache);
  for(const k of Object.keys(staged)){
   assert.ok(visible[k]>0,k);
   assert.deepEqual(inside(staged[k],anchor,visible[k]),inside(exact[k],anchor,visible[k]),JSON.stringify({word,lat,lon,k,anchor}));
  }
 }
}
});

test('moving windows reproject original roots, headings and mesh heights after a late terrain swap',()=>{
 const seed=seedFromText('Aster'),cache=makePropCellCache();
 const old=landingFrame(landingPoint(fromGeo(.31,.53),seed));
 const next=landingFrame(localDirection(old,1280,590));
 const height=(x,y)=>.012*x-.25*y;
 const staged=scatterSurface(next,seed,height);
 const original=scatterSurface(old,seed,()=>-123,[1490,590],undefined,cache);
 assert.ok(original.grass.length>0);
 for(const [x,worker,expected] of [
  [209,null,['cache','cache','cache','cache']],
  [188,staged,['worker','cache','cache','cache']],
  [104,staged,['worker','worker','scatter','worker']],
  [670,null,['scatter','scatter','scatter','scatter']]
 ]){
  const anchor=[x,0],{values,anchors,sources}=rebaseSurface(next,seed,height,anchor,cache,worker);
  assert.deepEqual([sources.forest,sources.grove,sources.grass,sources.stone],expected);
  if(sources.grass==='cache')assert.ok(Math.abs(anchors.grass[0]-210)<.2);
  const exact=scatterSurface(next,seed,height,anchor);
  for(const [k,r] of Object.entries(visible))
   assert.deepEqual(inside(values[k],anchor,r),inside(exact[k],anchor,r),k+' at '+x);
 }
});

test('a different seed, opposite hemisphere or released site cannot supply cached props',()=>{
 const cache=makePropCellCache(),a=landingFrame(fromGeo(.31,.53)),b=landingFrame(a.d.map(x=>-x));
 for(const [frame,seed] of [[a,1],[b,1],[b,2],[b,2]]){
  const {sources}=rebaseSurface(frame,seed,()=>0,[0,0],cache);
  assert.ok(Object.values(sources).every(x=>x==='scatter'));
  if(seed===2)cache.clear();
 }
});

test('only cold bands above the descent preload threshold can defer a swap',()=>{
 const frame=landingFrame(fromGeo(.31,.53)),seed=seedFromText('Aster'),height=()=>0;
 const cache=makePropCellCache(),staged=scatterSurface(frame,seed,height,[0,0],undefined,cache);
 const swap=(alt,worker=null,cells=makePropCellCache())=>rebaseSurface(frame,seed,height,[0,0],cells,worker,alt);
 const cold=swap(1000);
 assert.deepEqual(cold.sources,{forest:'scatter',grove:'deferred',grass:'deferred',stone:'deferred'});
 const warm=swap(1000,null,cache),prepared=swap(1000,staged);
 for(const [key,def] of Object.entries(propBands)){
  assert.equal(warm.sources[key],'cache');
  assert.equal(prepared.sources[key],'worker');
  const edge=swap(preloadAltitude(def));
  assert.equal(edge.sources[key],'scatter');
  assert.deepEqual(edge.anchors[key],[0,0]);
  for(const kind of def.kinds){
   assert.deepEqual(edge.values[kind],staged[kind]);
   if(key==='forest')continue;
   assert.equal(cold.anchors[key],null);
   assert.deepEqual(cold.values[kind],new Float32Array());
  }
 }
});
