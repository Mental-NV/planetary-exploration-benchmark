import {RADIUS,hash,noise,scale,clamp,dot,dryTerrain,elevation} from './world.js';
import {localDirection,relief,landingFrame} from './landing.js';
import {rebaseHeading} from './navigation.js';
import {basinForSeed,localWaterLevel,riverRockDepth,waterlineFor} from './inland-water.js';
import {planetCells} from './planet-cells.js';
import {BIOMES,biomeClimate,classifyBiome,PREVAILING_WIND} from './biomes.js';
import {treeMesh,trees,canopy,saplings} from './tree-mesh.js';
import {groundCover,coverMesh} from './ground-cover.js';

const EMPTY=()=>new Float32Array();
const shapes=[...trees,...groundCover,'stone','riverRock'];
export const propBands={
 forest:{key:10,spacing:24,extent:2030,range:1430,step:460,kinds:canopy},
 grove:{key:40,spacing:8,extent:510,range:357,step:104,kinds:saplings},
 grass:{key:20,spacing:3,extent:168,range:128,step:32,kinds:groundCover},
 stone:{key:30,spacing:11,extent:640,range:400,step:180,kinds:['stone','riverRock']}
};
// Leave time for a cold placement scan during descent.
export const preloadAltitude=band=>band.range*1.5+160;
const visibleAt=Object.fromEntries(Object.values(propBands).flatMap(b=>b.kinds.map(k=>[k,b.range])));
export {shapes,visibleAt};
// The grass band has the tightest margin: 168 m extent versus 128 m
// eye clip, leaving room for the mesh, wind, and a conservative offset.
export const STAGED_PROPS_MAX_OFFSET=28;
// Retain one footprint per band. Cache planet-fixed facts only; x/y, yaw,
// and root height are recomputed against the current tangent frame and mesh.
export function makePropCellCache(){
 let seedKey=null;
 const windows=new Map();
 return {
  get(seed,band){return seed===seedKey?windows.get(band):undefined;},
  put(seed,band,window){
   if(seed!==seedKey){seedKey=seed;windows.clear();}
   windows.set(band,window);
  },
  clear(){windows.clear();}
 };
}
function plantForCell(dir,rnd,seed,level,band,basin){
 if(level<=0)return null;
 const line=waterlineFor(dir,basin,level);
 if(band==='stone'&&line<0&&rnd(3)<.13){
  const depth=riverRockDepth(dir,basin,level);
  if(depth)return {kind:'riverRock',depth,size:1.55+1.35*rnd(4),cellFrame:landingFrame(dir),
   heading:rnd(5)*6.28318,variation:rnd(6)};
 }
 if(line<.15||level<localWaterLevel(dir,basin)+.15)return null;
 const {temperature,moisture,ice}=biomeClimate(dir,level,seed);
 if(ice>.01)return null;
 const biome=classifyBiome(level,temperature,moisture);
 const dry=biome===BIOMES.desert?dryTerrain(dir,seed,elevation(dir,seed)):null;
 let kind,size,rate;
 const forest=biome===BIOMES.temperate||biome===BIOMES.tropical;
 if(band==='forest'||band==='grove'){
  if(level<4||line<1)return null;
  if(biome===BIOMES.ice||biome===BIOMES.desert)return null;
  const cluster=noise(scale(dir,RADIUS/152),seed^0xb731);
  rate=forest ? .22+.46*cluster : biome===BIOMES.grass ? .12*clamp((cluster-.42)*2.8,0,1) : biome===BIOMES.coast ? .10 : .014;
  const species=rnd(8);
  if(temperature>.70&&(forest||biome===BIOMES.coast))
   kind=species<(biome===BIOMES.coast?.65:.22)?'palm':'broadleaf';
  else if(species<clamp((temperature-.29)*1.48,0,.65))kind='broadleaf';
  else kind=rnd(9)>.52?'conifer':'pine';
  size=5+rnd(4)*10.2;
  if(band==='grove'){
   if(!forest&&biome!==BIOMES.coast)return null;
   rate=clamp((cluster-.22)*2.1,0,.91)*(forest?1:.27);
   kind=temperature>.7||kind==='broadleaf'?'youngBroadleaf':'youngFir';
   size=(2.7+8.1*rnd(4))*(biome===BIOMES.tropical?1.26:1);
  }
 } else if(band==='grass'){
  if(biome===BIOMES.ice)return null;
  const patch=noise(scale(dir,RADIUS/24),seed^0x8891);
  const sparse=biome===BIOMES.desert||biome===BIOMES.tundra;
  rate=sparse?.09+.18*patch:.47+.53*patch;
  if(dry)rate*=1-.88*dry.strength*dry.sand;
  kind='grass';size=(.44+rnd(4)*.81)*(.69+patch)*(sparse?.52:1.);
  if(line<2.8){
   if(temperature<.22||moisture<.32||patch<.34)return null;
   kind='reed';size=.77+rnd(4)*1.12;
  }else if(forest&&rnd(8)<.021){
   kind='deadfall';size=1.65+2.7*rnd(4);
  }else if(rnd(8)<(forest?.26:sparse?.42:.09)){
   kind='shrub';size=(.61+1.94*rnd(4))*(sparse?.48:1);
  }else if(biome===BIOMES.alpine&&rnd(8)<.28){
   kind='flower';size=.34+.41*rnd(4);
  }
 } else {
  rate=biome===BIOMES.alpine||biome===BIOMES.desert?.33:.12;
  kind='stone';size=.22+rnd(4)**2*2.35;
  if(dry){
   // Blocks collect below steep ledges. Leave mobile sand mostly bare.
   const apron=dry.strength*clamp(1-Math.abs(dry.radius-.267)/.082,0,1);
   const patch=noise(scale(dir,RADIUS/57),seed^1231);
   rate=rate*(1-.96*dry.strength*dry.sand)+apron*patch;
   size*=1+apron*(.7+1.6*patch)-.68*dry.strength*dry.sand;
  }
 }
 if(rnd(3)>=rate)return null;
 const cellFrame=landingFrame(dir);
 const dx=relief(localDirection(cellFrame,1.5,0),seed,basin)-level;
 const dy=relief(localDirection(cellFrame,0,1.5),seed,basin)-level;
 const slope=Math.hypot(dx,dy)/1.5;
 if(slope>(trees.includes(kind)?.55:kind==='deadfall'?.2:1.5))return null;
 // A cool, windward hillside can support stunted trees with branches
 // concentrated on the lee side. Sample the broader relief so a small
 // hummock at the trunk cannot turn a sheltered stand into a flagged one.
 if((kind==='pine'||kind==='conifer')&&level>900&&temperature<.6){
  const u=dot(cellFrame.east,PREVAILING_WIND),v=dot(cellFrame.north,PREVAILING_WIND);
  const speed=Math.hypot(u,v);
  if(speed>.12){
   const upwind=localDirection(cellFrame,-160*u/speed,-160*v/speed);
   const rise=level-relief(upwind,seed,basin);
   const exposure=clamp((rise-18)/33,0,1)*clamp((.6-temperature)/.13,0,1)*clamp((level-900)/320,0,1);
   if(rnd(10)<.86*exposure){
    const heading=Math.atan2(v,u)+.48*(rnd(5)-.5);
    return {kind:'windPine',size:size*(.91-.28*exposure),cellFrame,heading,variation:rnd(6)};
   }
  }
 }
 // Fallen wood lies along the local contour. Instance yaw rotates +X
 // counterclockwise in the tangent plane.
 const heading=kind==='deadfall'?Math.atan2(dx,-dy):rnd(5)*6.28318;
 return {kind,size,cellFrame,heading,variation:rnd(6)};
}
function appendInstance(out,frame,meshHeight,plant,x,y){
 const {kind,size,cellFrame,heading,variation}=plant;
 const yaw=Math.PI/2-rebaseHeading(cellFrame,frame,Math.PI/2-heading);
 // On water the mesh is the support plane. Embed these rocks in the
 // underlying bed while preserving the water height used for hovering.
 out[kind].push(x,y,meshHeight(x,y)-.03-(plant.depth??0),size,yaw,variation);
}
export function scatterSurface(...args){
 const job=scatterSteps(...args);
 let step;
 do step=job.next();while(!step.done);
 return step.value;
}

// One band per moving job. Publish the new cache only after the last
// cell so cancelling a partial scan leaves the previous window usable.
export function* scatterSteps(frame,seed,meshHeight,anchor=[0,0],only=Object.keys(propBands),cache=null){
 const out=Object.fromEntries(shapes.map(k=>[k,[]]));
 const [ax,ay]=anchor,aim=localDirection(frame,ax,ay),basin=basinForSeed(seed);
 for(const band of only){
  const {spacing,extent,key}=propBands[band];
  const previous=cache?.get(seed,band)?.cells;
  const window=cache?{aim,cells:new Map(),roots:[]}:null;
  let count=0;
  for(const {direction:dir,rnd,row,col} of planetCells(aim,spacing,extent,seed,key)){
   if(++count%96===0)yield;
   const east=dot(dir,frame.east),north=dot(dir,frame.north);
   if((east*RADIUS-ax)**2+(north*RADIUS-ay)**2>(extent+spacing+14)**2)continue;
   const id=window?row+','+col:null;
   const cell=previous?.get(id)??{level:relief(dir,seed,basin)};
   window?.cells.set(id,cell);
   const x=east*(RADIUS+cell.level),y=north*(RADIUS+cell.level);
   if((x-ax)**2+(y-ay)**2>extent**2)continue;
   if(cell.plant===undefined)cell.plant=plantForCell(dir,rnd,seed,cell.level,band,basin);
   if(!cell.plant)continue;
   window?.roots.push(cell);
   appendInstance(out,frame,meshHeight,cell.plant,x,y);
  }
  cache?.put(seed,band,window);
 }
 return Object.fromEntries(shapes.map(k=>[k,out[k].length?new Float32Array(out[k]):EMPTY()]));
}

// The worker's origin can be hundreds of metres behind a fast-moving eye
// when the mesh arrives. Keep each complete moving window that still covers
// the eye. Always project from the original planet cells, never rounded GPU
// attributes or a previous terrain height.
export function rebaseSurface(frame,seed,meshHeight,anchor,cache,staged=null,alt=0){
 const aim=localDirection(frame,...anchor),offset=Math.hypot(...anchor);
 const values={},anchors={},sources={};
 for(const [band,{step,kinds}] of Object.entries(propBands)){
  const limit=band==='grass'?STAGED_PROPS_MAX_OFFSET:step;
  if(staged&&offset<=limit){
   anchors[band]=[0,0];sources[band]='worker';
   for(const k of kinds)values[k]=staged[k];
   continue;
  }
  const window=cache.get(seed,band);
  if(window&&RADIUS*Math.hypot(...aim.map((v,i)=>v-window.aim[i]))<=limit){
   anchors[band]=[dot(window.aim,frame.east)*RADIUS,dot(window.aim,frame.north)*RADIUS];
   sources[band]='cache';
   const out=Object.fromEntries(kinds.map(k=>[k,[]]));
   for(const {level,plant} of window.roots){
    const d=plant.cellFrame.d;
    appendInstance(out,frame,meshHeight,plant,dot(d,frame.east)*(RADIUS+level),dot(d,frame.north)*(RADIUS+level));
   }
   for(const k of kinds)values[k]=new Float32Array(out[k]);
  }else if(alt>preloadAltitude(propBands[band])){
   // A footprint in the previous tangent frame cannot be drawn here.
   // Clear its buffers and let refresh schedule a scan on descent.
   anchors[band]=null;sources[band]='deferred';
   for(const k of kinds)values[k]=EMPTY();
  }else{
   anchors[band]=[...anchor];sources[band]='scatter';
   const fresh=scatterSurface(frame,seed,meshHeight,anchor,[band],cache);
   for(const k of kinds)values[k]=fresh[k];
  }
 }
 return {values,anchors,sources};
}

export function makePropMesh(kind,detail=false){
 const a=[];
 // The mesh buffer stores position, face normal, and sRGB-ish material.
 function tri(p,q,r,color){
  const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],v=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(Math.hypot(...n)<1e-8)return;
  for(const pt of [p,q,r])a.push(...pt,...scale(n,1/Math.hypot(...n)),...color);
 }
 function lathe(profile,segments,color,offset=[0,0],jitter=0){
  const p=(n,i)=>{
   const [r,z]=profile[n],ang=i/segments*Math.PI*2;
   const wiggle=1+jitter*(hash(i%segments,n,0,871)-.5);
   return [offset[0]+r*wiggle*Math.cos(ang),offset[1]+r*wiggle*Math.sin(ang),z];
  };
  for(let n=0;n<profile.length-1;n++)for(let i=0;i<segments;i++){
   const s=p(n,i),t=p(n,i+1),u=p(n+1,i),v=p(n+1,i+1);
   const c=scale(color,.87+.26*hash(i,n,1,861));
   tri(s,t,u,c);tri(t,v,u,c);
  }
 }
 if(trees.includes(kind))treeMesh(kind,tri,detail);
 else if(kind==='stone'){
  lathe([[0,-.08],[.57,.02],[.64,.26],[.43,.55],[.23,.67],[0,.74]],7,[.35,.32,.27],[0,0],.85);
 } else if(kind==='riverRock'){
  lathe([[0,-.13],[.49,0],[.58,.22],[.45,.46],[.28,.61],[0,.68]],9,[.29,.29,.27],[0,0],.52);
 } else coverMesh(kind,tri);
 return new Float32Array(a);
}
