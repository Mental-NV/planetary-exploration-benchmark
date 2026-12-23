// Trace a polyline through the indexed triangles, including every ring join.
// Signed waterline is affine on each span. Its maximum is at an endpoint.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PRESETS} from '../src/quality.js';
import {RADIUS,scale,seedFromText} from '../src/world.js';
import {basinForSeed,forkCenter,localWaterLevel,riverCenter,watershedDirection} from '../src/inland-water.js';
import {landingFrame,relief,RING_STRIDE} from '../src/landing.js';
import {worldToSite} from '../src/navigation.js';
import {terrainSource} from '../src/refinement.js';

function spans(rings,[x,y],[endX,endY],datum){
 const dx=endX-x,dy=endY-y,rows=[];
 const left=Math.min(x,endX),right=Math.max(x,endX),bottom=Math.min(y,endY),top=Math.max(y,endY);
 for(const [level,{data,indices}] of rings.entries()){
  const radius=8*2**level;
  if(radius*1.003<Math.max(left,-right,bottom,-top))continue;
  if(level&&radius*.499>Math.max(right,-left,top,-bottom))break;
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*RING_STRIDE,b=indices[i+1]*RING_STRIDE,c=indices[i+2]*RING_STRIDE;
   const ax=data[a],ay=data[a+1];
   if(Math.max(ax,data[b],data[c])<left||Math.min(ax,data[b],data[c])>right||
    Math.max(ay,data[b+1],data[c+1])<bottom||Math.min(ay,data[b+1],data[c+1])>top)continue;
   const bx=data[b]-ax,by=data[b+1]-ay,cx=data[c]-ax,cy=data[c+1]-ay;
   const area=bx*cy-cx*by;
   assert.ok(area>0,'Inverted triangle');
   const u=((x-ax)*cy-(y-ay)*cx)/area,v=((y-ay)*bx-(x-ax)*by)/area;
   const du=(dx*cy-dy*cx)/area,dv=(dy*bx-dx*by)/area;
   let lo=0,hi=1;
   for(const [start,slope] of [[u,du],[v,dv],[1-u-v,-du-dv]]){
    if(slope>0)lo=Math.max(lo,-start/slope);
    else if(slope<0)hi=Math.min(hi,-start/slope);
    else if(start< -1e-10)hi=-1;
   }
   if(lo>=hi)continue;
   const sample=(k,t)=>data[a+k]+(u+du*t)*(data[b+k]-data[a+k])+(v+dv*t)*(data[c+k]-data[a+k]);
   const point=t=>[x+t*dx,y+t*dy,RADIUS+datum+sample(2,t)];
   const start=point(lo),end=point(hi);
   // Radial distance along a chord may have an interior minimum.
   const delta=end.map((p,j)=>p-start[j]);
   const dot=values=>values.reduce((sum,n,j)=>sum+n*delta[j],0);
   const closest=Math.max(0,Math.min(1,-dot(start)/(dot(delta)||1)));
   const low=Math.hypot(...start.map((p,j)=>p+closest*delta[j]))-RADIUS;
   rows.push({lo,hi,level,line:Math.max(sample(6,lo),sample(6,hi)),low,
    first:Math.hypot(...start)-RADIUS,last:Math.hypot(...end)-RADIUS});
  }
 }
 return rows.sort((a,b)=>a.lo-b.lo||b.hi-a.hi);
}

function trace(name,seed,b,quality,reach){
 const primary=basinForSeed(seed),fork=reach==='fork';
 const from=fork?-24000:b.length*2.4+b.glaciation*b.terminus-50;
 const to=fork?b.junction:b.mouth-12000;
 // Follow the same lake crossing as watershed-profile.mjs.
 const route=y=>{
  const x=fork?forkCenter(b,y):riverCenter(b,y)*(y<0?1:Math.min(1,y/(.62*b.length)));
  return watershedDirection(b,x,y);
 };
 const result={name,id:b.id,quality,reach,from,to,frames:0,segments:0,spans:0,joins:0,maxLine:-Infinity,
  maxGap:0,maxRise:0,maxJoin:0,maxReplacement:0};
 let lowest=Infinity,previous,level;
 for(let begin=from;begin>to;begin-=2000){
  const end=Math.max(to,begin-2000),frame=landingFrame(route((begin+end)/2));
  const datum=relief(frame.d,seed,primary);
  const local=y=>{
   const d=route(y);
   return worldToSite(frame,datum,scale(d,RADIUS+localWaterLevel(d,primary)));
  };
  const points=[];
  for(let y=begin;y>end;y-=50)points.push([y,local(y)]);
  points.push([end,local(end)]);
  const r=Math.max(...points.map(([,p])=>Math.max(Math.abs(p[0]),Math.abs(p[1]))));
  const count=1+Math.max(0,Math.ceil(Math.log2(r*1.003/8)));
  const source=terrainSource(frame,seed,21,quality),rings=Array(count);
  for(let i=0;i<count;i++){
   const l=result.frames%2?i:count-i-1;
   rings[l]=source(l);
  }
  result.frames++;
  level=undefined;
  for(let j=1;j<points.length;j++){
   const [y,a]=points[j-1],[next,target]=points[j];
   const length=Math.hypot(target[0]-a[0],target[1]-a[1]);
   let cursor=0;
   result.segments++;
   for(const p of spans(rings,a,target,datum)){
    if(p.hi<=cursor)continue;
    result.spans++;
    const station=y+(next-y)*p.lo;
    const rise=Math.max(p.first-lowest,p.last-Math.min(p.low,lowest));
    if(rise>result.maxRise){result.maxRise=rise;result.riseAt=station;}
    lowest=Math.min(lowest,p.low);
    if(p.line>result.maxLine){result.maxLine=p.line;result.shallowAt=station;}
    if(previous!==undefined&&p.level!==level){
     const key=level===undefined?'maxReplacement':'maxJoin';
     if(level!==undefined)result.joins++;
     result[key]=Math.max(result[key],Math.abs(p.first-previous));
    }
    result.maxGap=Math.max(result.maxGap,length*(p.lo-cursor));
    previous=p.last;level=p.level;cursor=p.hi;
   }
   result.maxGap=Math.max(result.maxGap,length*(1-cursor));
  }
 }
 assert.ok(Object.values(result).every(v=>typeof v!=='number'||Number.isFinite(v)));
 return result;
}

const dir=process.env.PLANET_EVIDENCE??'evidence/transects';
const names=process.argv.slice(2),tiers=(process.env.PLANET_TIERS??'low,high').split(',');
assert.ok(tiers.every(t=>Object.hasOwn(PRESETS,t)));
await mkdir(dir,{recursive:true});
const rows=[];
for(const name of names.length?names:['Aster']){
 const seed=seedFromText(name),primary=basinForSeed(seed);
 for(const b of [primary,primary.secondary])for(const tier of tiers)for(const reach of ['main','fork']){
  const row=trace(name,seed,b,tier,reach);
  console.log(JSON.stringify(row));
  rows.push(row);
  if(!row.joins||row.maxLine>=0||row.maxGap>.00001||Math.max(row.maxJoin,row.maxRise,row.maxReplacement)>.05)process.exitCode=1;
  await writeFile(dir+'/results.json',JSON.stringify(rows,null,2));
 }
}
