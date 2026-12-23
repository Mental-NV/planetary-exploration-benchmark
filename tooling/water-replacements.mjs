import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PRESETS} from '../src/quality.js';
import {RADIUS,scale,seedFromText} from '../src/world.js';
import {basinForSeed,forkCenter,localWaterLevel,riverCenter,riverHalfWidth,watershedDirection,waterlineFor} from '../src/inland-water.js';
import {landingFrame,relief} from '../src/landing.js';
import {relativeToWorld,worldToSite} from '../src/navigation.js';
import {terrainSource} from '../src/refinement.js';
import {meshHeight} from '../src/ground.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/replacements';
await mkdir(dir,{recursive:true});
const seeds=process.argv.slice(2);
const tiers=(process.env.PLANET_TIERS??'low,high').split(',');
assert.ok(tiers.every(tier=>Object.hasOwn(PRESETS,tier)),'Unknown terrain preset');
const rows=[];
for(const name of seeds.length?seeds:['Aster']){
 const seed=seedFromText(name),primary=basinForSeed(seed);
 for(const b of [primary,primary.secondary])for(const quality of tiers){
  const stations=[
   ['lake',0],['spillway',-b.length],['junction',b.junction],['fork',-31000],['landing',b.mouth+6500],
   ...Array.from({length:9},(_,i)=>['grade'+i,b.mouth+i*(-1.3*b.length-b.mouth)/8])
  ];
  for(const [station,y] of stations){
   const center=t=>station==='lake'?0:station==='fork'?forkCenter(b,t):riverCenter(b,t);
   const x=center(y),points=[];
   for(const dy of [-64,-16,-2,0,2,16,64]){
    const width=station==='lake'?1024:station==='fork'?b.fork:riverHalfWidth(b,y+dy);
    for(const f of [-1.12,-.9,-.5,0,.5,.9,1.12]){
     const d=watershedDirection(b,center(y+dy)+width*f,y+dy);
     const bed=relief(d,seed,primary),line=waterlineFor(d,primary,bed),level=localWaterLevel(d,primary);
     if(Math.abs(line)<.05)continue;
     points.push({d,dy,f,bed,line,level,heights:[],lines:[]});
    }
   }
   for(const [offset,north] of [[-512,0],[1536,37]]){
    const frame=landingFrame(watershedDirection(b,x+offset,y+north)),datum=relief(frame.d,seed,primary);
    const source=terrainSource(frame,seed,21,quality),rings=new Array(21);
    const levels=new Set();
    const projected=points.map(({d,bed,level})=>{
     const [u,v]=worldToSite(frame,datum,scale(d,RADIUS+Math.max(bed,level)));
     const r=Math.max(Math.abs(u),Math.abs(v)),l=Math.max(0,Math.ceil(Math.log2(r/8)));
     levels.add(l);
     // Perspective onto an elevated surface moves a dyadic boundary.
     if(l&&r<4.02*2**l)levels.add(l-1);
     if(r>7.98*2**l)levels.add(l+1);
     return [u,v];
    });
    for(const l of [...levels].sort((a,b)=>Math.sign(offset)*(a-b)))rings[l]=source(l);
    points.forEach((point,i)=>{
     const [u,v]=projected[i];
     point.heights.push(Math.hypot(...relativeToWorld(frame,datum,u,v,meshHeight(rings,u,v)))-RADIUS);
     point.lines.push(meshHeight(rings,u,v,6));
    });
   }
   const wet=points.filter(p=>p.line<0);
   assert.ok(wet.length&&points.every(p=>[...p.heights,...p.lines].every(Number.isFinite)));
   const delta=p=>Math.abs(p.heights[0]-p.heights[1]);
   const error=p=>Math.max(...p.heights.map(h=>Math.abs(h-p.level)));
   const worst=wet.toSorted((a,b)=>delta(b)-delta(a))[0];
   const bad=points.filter(p=>p.lines.some(line=>(line<0)!==(p.line<0)));
   const failures=wet.filter(p=>delta(p)>.05||error(p)>.05);
   const row={name,id:b.id,quality,station,x,y,wet:wet.length,dry:points.length-wet.length,
    max:delta(worst),error:Math.max(...wet.map(error)),wrong:bad.length,failed:failures.length,worst,failures,bad};
   rows.push(row);
   if(bad.length||failures.length)process.exitCode=1;
  }
  const subset=rows.slice(-stations.length);
  console.log(name,b.id,quality,subset.map(r=>[r.station,r.max.toFixed(3),r.error.toFixed(3),r.failed,r.wrong]));
  await writeFile(dir+'/results.json',JSON.stringify(rows));
 }
}
