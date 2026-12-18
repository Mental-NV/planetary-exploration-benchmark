import {RADIUS, scale, unit, add, cross, dot, elevation, fbm, noise, clamp, lerp} from './world.js';

import {basinForSeed,basinBed,localWaterLevel,waterlineFor} from './inland-water.js';

export const RING_STRIDE=10;
export function landingFrame(d){
 const east=Math.hypot(d[0],d[2])<1e-12?unit(cross([1,0,0],d)):unit(cross([0,1,0],d));
 return {d,east,north:unit(cross(d,east))};
}
export function localDirection(frame,x,y){
 return unit(add(frame.d,add(scale(frame.east,x/RADIUS),scale(frame.north,y/RADIUS))));
}
export function relief(d,seed,basin=basinForSeed(seed)){
 // Small amplitudes don't affect orbital construction, but the same seed
 // still controls each spatial band. Coordinates remain planet-fixed.
 const macro=elevation(d,seed),land=clamp(macro/490,0,1);
 const ridge=1-Math.abs(2*noise(scale(d,327),seed^685)-1);
 const valleys=fbm(d,720,5,seed^468)-.48;
 const foothills=fbm(d,3900,5,seed^572)-.47;
 // Sharpen ridges only in existing high country. The coordinates are
 // planet-fixed and the lower-elevation coastline is left unchanged.
 const weight=clamp((macro-1900)/1500,0,1);
 let range=0;
 if(weight>0){
  const bend=(noise(scale(d,430),seed^7401)-.5)*.0034;
  const q=[(d[0]+bend)*1390,d[1]*520,(d[2]-bend)*1580];
  const spine=1-Math.abs(2*noise(q,seed^8093)-1);
  const gullies=1-Math.abs(2*noise(q.map(v=>v*3.1),seed^7129)-1);
  range=weight*weight*((spine**3-.18)*1160+(gullies**2-.32)*199);
 }
 const raw=macro+range+land*(ridge**3*440+valleys*740+foothills*123)
     +(fbm(d,8400,5,seed^317)-.48)*55
     +(fbm(d,290000,4,seed^201)-.47)*1.3;
 return basinBed(d,basin,raw);
}
export function landingPoint(initial,seed,kind='land'){
 const candidates=[initial];
 const frame=landingFrame(initial);
 for(let ring=1;ring<=16;ring++){
  for(let i=0;i<ring*8;i++){
   const a=i*Math.PI*2/(ring*8),r=ring*115_000;
   candidates.push(localDirection(frame,Math.cos(a)*r,Math.sin(a)*r));
  }
 }
 const light=[.271,.739,.617];
 if(kind==='sea')return candidates.find(d=>elevation(d,seed)<-420 && dot(d,light)>.48)??candidates.reduce((a,b)=>elevation(a,seed)<elevation(b,seed)?a:b);
 return candidates.find(d=>elevation(d,seed)>420 && dot(d,light)>.38)
        ?? candidates.reduce((a,b)=>elevation(a,seed)>elevation(b,seed)?a:b);
}
export function ringIndex(i,j,l,levels=21){
 // The two fine triangles meeting an odd boundary vertex are remapped
 // onto the coarse endpoint. One degenerates; the other spans the edge.
 if(l<levels-1){
  if(Math.abs(i)===8&&j%2)j--;
  if(Math.abs(j)===8&&i%2)i--;
 }
 return (j+8)*17+i+8;
}
// A landing site is generated once per frame. Co-located samples at the
// 2:1 LOD boundaries, and neighbors used by stitching, share exact data.
export function makeRingSource(frame,seed,levels=21){
 const basin=basinForSeed(seed),r=8,center=scale(frame.d,RADIUS+relief(frame.d,seed,basin));
 const samples=new Map();
 const raw=(x,y)=>{
  const key=levels<=21?x*33554432+y:x+","+y; // Default ±2^23 m axes pack exactly.
  const previous=samples.get(key);if(previous)return previous;
  const d=localDirection(frame,x,y);
  const h=relief(d,seed,basin),surface=localWaterLevel(d,basin);
  const waterline=waterlineFor(d,basin,h);
  const local=add(scale(d,RADIUS+Math.max(surface,h)),scale(center,-1));
  let n=d;
  if(h>1780&&surface===0){
   const cell=landingFrame(d),step=78;
   const gradX=(relief(localDirection(cell,step,0),seed,basin)-relief(localDirection(cell,-step,0),seed,basin))/(2*step);
   const gradY=(relief(localDirection(cell,0,step),seed,basin)-relief(localDirection(cell,0,-step),seed,basin))/(2*step);
   n=unit(add(d,add(scale(cell.east,-gradX),scale(cell.north,-gradY))));
  }
  const vertex=[dot(local,frame.east),dot(local,frame.north),dot(local,frame.d),x,y,h,waterline,
    dot(n,frame.east),dot(n,frame.north),dot(n,frame.d)];
  samples.set(key,vertex);return vertex;
 };
 return level=>{
  const s=2**level,data=new Float32Array((r*2+1)**2*RING_STRIDE);
  const at=(i,j)=>raw(i*s,j*s);
  let n=0;
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   // Adjacent rings have a 2:1 spacing ratio. Project odd outer edge
   // samples onto the coarse ring's edge, including the radial component.
   let p=at(i,j);
   if(level<levels-1 && Math.abs(i)===r && j%2)
    p=add(scale(at(i,j-1),.5),scale(at(i,j+1),.5));
   if(level<levels-1 && Math.abs(j)===r && i%2)
    p=add(scale(at(i-1,j),.5),scale(at(i+1,j),.5));
   data.set(p,n);n+=RING_STRIDE;
  }
  const faces=[];
  for(let j=-r;j<r;j++)for(let i=-r;i<r;i++){
   if(level>0&&i>=-4&&i<4&&j>=-4&&j<4)continue;
   const a=ringIndex(i,j,level,levels),b=ringIndex(i+1,j,level,levels);
   const c=ringIndex(i,j+1,level,levels),d=ringIndex(i+1,j+1,level,levels);
   // At the positive corner both odd edge vertices snap backwards.
   // Use the opposite diagonal so the interior vertex stays connected.
   if(i===7&&j===7&&level<levels-1){faces.push(a,b,d,a,d,c);continue;}
   if(a!==b&&b!==c&&c!==a)faces.push(a,b,c);
   if(b!==d&&d!==c&&c!==b)faces.push(b,d,c);
  }
  return {data,indices:new Uint16Array(faces),center};
 };
}
export function makeRing(frame,seed,level,levels=21){
 return makeRingSource(frame,seed,levels)(level);
}
