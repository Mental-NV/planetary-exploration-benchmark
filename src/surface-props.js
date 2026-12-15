import {RADIUS,hash,noise,scale,clamp,dot} from './world.js';
import {localDirection,relief,landingFrame} from './landing.js';
import {rebaseHeading} from './navigation.js';
import {basinForSeed,localWaterLevel} from './inland-water.js';
import {planetCells} from './planet-cells.js';
import {BIOMES,biomeClimate,classifyBiome} from './biomes.js';

const EMPTY=()=>new Float32Array();
const shapes=['conifer','broadleaf','grass','stone'];
const visibleAt={conifer:1430,broadleaf:1430,grass:128,stone:400};
export const propBands={
 forest:{spacing:24,extent:2030,step:460,kinds:['conifer','broadleaf']},
 grass:{spacing:3,extent:168,step:32,kinds:['grass']},
 stone:{spacing:11,extent:640,step:180,kinds:['stone']}
};
export {shapes,visibleAt};
// The grass band has the tightest margin: 168 m extent versus 128 m
// eye clip, leaving room for the mesh, wind, and a conservative offset.
export const STAGED_PROPS_MAX_OFFSET=28;
// Retain one footprint per band. Cache planet-fixed facts only; x/y, yaw,
// and root height are recomputed against the current tangent frame and mesh.
export function makePropCellCache(){
 let seedKey=null;
 const windows=new Map();
 return (seed,band)=>{
  if(seed!==seedKey){seedKey=seed;windows.clear();}
  const previous=windows.get(band),current=new Map();
  windows.set(band,current);
  return {previous,current};
 };
}
function plantForCell(dir,rnd,seed,level,band,basin){
 if(level<Math.max(4,localWaterLevel(dir,basin)+1))return null;
 const {temperature,moisture}=biomeClimate(dir,level,seed);
 const biome=classifyBiome(level,temperature,moisture);
 let kind,size,rate;
 if(band==='forest'){
  if(biome===BIOMES.ice||biome===BIOMES.desert)return null;
  const cluster=noise(scale(dir,RADIUS/152),seed^0xb731);
  const forest=biome===BIOMES.temperate||biome===BIOMES.tropical;
  rate=forest ? .22+.46*cluster : biome===BIOMES.grass ? .12*clamp((cluster-.42)*2.8,0,1) : biome===BIOMES.coast ? .10 : .014;
  kind=temperature>.72 && rnd(8)>.22?'broadleaf':'conifer';size=5+rnd(4)*10.2;
 } else if(band==='grass'){
  rate=biome===BIOMES.ice?.02:biome===BIOMES.desert?.08:.72;
  kind='grass';size=.23+rnd(4)*.69;
 } else {
  rate=biome===BIOMES.alpine||biome===BIOMES.desert?.33:.12;
  kind='stone';size=.22+rnd(4)**2*2.35;
 }
 if(rnd(3)>=rate)return null;
 const cellFrame=landingFrame(dir);
 const slope=Math.hypot(relief(localDirection(cellFrame,1.5,0),seed,basin)-level,relief(localDirection(cellFrame,0,1.5),seed,basin)-level)/1.5;
 if(slope>(band==='forest'?.55:1.5))return null;
 return {kind,size,cellFrame,heading:rnd(5)*6.28318,variation:rnd(6)};
}
export function scatterSurface(frame,seed,meshHeight,anchor=[0,0],only=Object.keys(propBands),cache=null){
 const out=Object.fromEntries(shapes.map(k=>[k,[]]));
 const [ax,ay]=anchor,aim=localDirection(frame,ax,ay),basin=basinForSeed(seed);
 for(const band of only){
  const {spacing,extent}=propBands[band],key=band==='forest'?10:band==='grass'?20:30;
  const window=cache?.(seed,band);
  for(const {direction:dir,rnd,row,col} of planetCells(aim,spacing,extent,seed,key)){
   const east=dot(dir,frame.east),north=dot(dir,frame.north);
   if((east*RADIUS-ax)**2+(north*RADIUS-ay)**2>(extent+spacing+14)**2)continue;
   const id=window?row+','+col:null;
   const cell=window?.previous?.get(id)??{level:relief(dir,seed,basin)};
   window?.current.set(id,cell);
   const x=east*(RADIUS+cell.level),y=north*(RADIUS+cell.level);
   if((x-ax)**2+(y-ay)**2>extent**2)continue;
   if(cell.plant===undefined)cell.plant=plantForCell(dir,rnd,seed,cell.level,band,basin);
   if(!cell.plant)continue;
   const {kind,size,cellFrame,heading,variation}=cell.plant;
   const terrain=meshHeight(x,y),yaw=rebaseHeading(cellFrame,frame,heading);
   out[kind].push(x,y,terrain-.03,size,yaw,variation);
  }
 }
 return Object.fromEntries(shapes.map(k=>[k,out[k].length?new Float32Array(out[k]):EMPTY()]));
}

export function makePropMesh(kind){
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
 if(kind==='conifer'||kind==='broadleaf'){
  lathe([[.035,0],[.018,.68],[0,.72]],6,[.20,.12,.064]);
  if(kind==='conifer'){
   for(let i=0;i<4;i++){
    const z=.2+i*.14,r=.24-i*.033;
    lathe([[0,z],[r,z+.025],[r*.71,z+.102],[0,z+.30]],8,[.12,.29,.12],[.015*(i%2),-.013*(i%2)],.45);
   }
  } else {
   const green=[.18,.36,.15];
   for(const [x,y,z,r] of [[0,0,.62,.27],[.11,.12,.70,.25],[-.16,.06,.65,.23],[.02,-.16,.68,.21],[-.053,.02,.78,.23]])
     lathe([[0,z-.18],[r*.8,z-.08],[r,z+.04],[r*.69,z+.17],[0,z+.24]],7,green,[x,y],.65);
  }
 } else if(kind==='stone'){
  lathe([[0,-.08],[.57,.02],[.64,.26],[.43,.55],[.23,.67],[0,.74]],7,[.35,.32,.27],[0,0],.85);
 } else if(kind==='grass'){
  for(let j=0;j<7;j++){
   const ang=j*6.283/7,dx=Math.sin(ang),dy=Math.cos(ang),s=.23+hash(j,3,7,5)*.49;
   tri([-.04*dy,.04*dx,0],[.048*dy,-.048*dx,0],[dx*.30,dy*.30,s],[.30,.42,.13]);
   tri([dx*.1-dy*.025,dy*.1+dx*.025,.20],[dx*.1+dy*.025,dy*.1-dx*.025,.20],[dx*.50,dy*.50,s],[.37,.46,.17]);
  }
 }
 return new Float32Array(a);
}
