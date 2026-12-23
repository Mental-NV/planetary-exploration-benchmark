// Full transverse sections for the outlet test in docs/testing/watersheds.md.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(resolve(process.env.PLANET_SOURCE??'.','src')+'/');
const {seedFromText}=await import(new URL('world.js',root));
const {relief}=await import(new URL('landing.js',root));
const {WORLD_VERSION,basinForSeed,forkCenter,localWaterLevel,riverCenter,riverHalfWidth,waterlineFor,watershedDirection}=
 await import(new URL('inland-water.js',root));

// Check the visible surface at the edge of the carve on both flanks,
// including points where a second channel crosses the section.
async function valleySides(file,seed,primary,b){
 const samples=['reach,x_m,y_m,half_width_m,water_m,left_m,right_m,above_both_m'];
 const result={};
 for(const reach of ['main','fork']){
  const fork=reach==='fork';
  const stats=result[reach]={stations:0,over24:0,max:0};
  for(let y=fork?b.junction:b.mouth;y<=(fork?-24000:-1.3*b.length);y+=100){
   const x=fork?forkCenter(b,y):riverCenter(b,y),width=fork?b.fork:riverHalfWidth(b,y);
   const level=localWaterLevel(watershedDirection(b,x,y),primary);
   const sides=[-3.5,3.5].map(k=>{
    const d=watershedDirection(b,x+k*width,y);
    return Math.max(relief(d,seed,primary),localWaterLevel(d,primary));
   });
   const delta=level-Math.max(...sides);
   samples.push([reach,x,y,width,level,...sides,delta].join(','));
   stats.stations++;
   if(delta>24)stats.over24++;
   if(delta>stats.max){stats.max=delta;stats.y=y;}
  }
 }
 await writeFile(file,samples.join('\n')+'\n');
 return result;
}

// Keep the outlet grid separate so earlier and later reports can be diffed.
async function upstream(file,seed,primary,b){
 const samples=['reach,x_m,y_m,original_m,bed_m,water_m,wet,nominal_half_width_m,downstream_grade'];
 const result={stations:0,dry:0,maxRise:0};
 const sample=(reach,x,y,last,width='')=>{
  const d=watershedDirection(b,x,y),original=relief(d,seed,null);
  const bed=relief(d,seed,primary),water=localWaterLevel(d,primary);
  const wet=waterlineFor(d,primary,bed)<0;
  const grade=last?(last.water-water)/Math.hypot(last.x-x,last.y-y):'';
  samples.push([reach,x,y,original,bed,water,+wet,width,grade].join(','));
  if(reach==='main'||reach==='fork'){
   result.stations++;
   if(!wet)result.dry++;
   if(last)result.maxRise=Math.max(result.maxRise,water-last.water);
  }
  return {x,y,water};
 };
 let last;
 const head=b.length*2.4+b.glaciation*b.terminus;
 for(let y=Math.floor((head-1)/100)*100;y>=b.mouth-12000;y-=100){
  // Cross the middle of the lake between the channel endpoints.
  const x=y<0?riverCenter(b,y):riverCenter(b,y)*Math.min(1,y/(.62*b.length));
  last=sample('main',x,y,last,Math.abs(y)>b.length?riverHalfWidth(b,y):'');
 }
 last=null;
 for(let y=-24000;y>=b.junction;y-=50)last=sample('fork',forkCenter(b,y),y,last,b.fork);
 for(const [name,y] of [['lake',0],['spillway',-1.3*b.length],['junction',b.junction]]){
  const center=y===0?0:riverCenter(b,y),span=y===0?Math.ceil(1.5*b.width/25)*25:4500;
  for(let offset=-span;offset<=span;offset+=25)sample(name,center+offset,y);
 }
 await writeFile(file,samples.join('\n')+'\n');
 return result;
}

const dir=process.env.PLANET_EVIDENCE??'evidence/watershed';
await mkdir(dir,{recursive:true});
const report=[],names=process.argv.slice(2);
for(const name of names.length?names:['Aster','Voyager','Night','123']){
 const seed=seedFromText(name),primary=basinForSeed(seed);
 for(const [index,b] of [primary,primary?.secondary].entries()){
  if(!b){
   const id=index?'Vale':'Reed';
   report.push({name,id,missing:true});console.log(name,id,'missing');
   continue;
  }
  const rows=['upstream_m,across_m,original_m,bed_m,water_m,wet'];
  const result={name,id:b.id,mouth:b.mouth,raised:0,offshoreBanks:0,seaFlanks:0};
  for(let s=-12000;s<=20000;s+=100){
   const y=b.mouth+s,x=riverCenter(b,y),w=riverHalfWidth(b,y);
   const offsets=Array.from({length:361},(_,i)=>(i-180)*25);
   offsets.push(-w,w);
   let center,left,right;
   for(const across of offsets.sort((a,b)=>a-b)){
    const d=watershedDirection(b,x+across,y),original=relief(d,seed,null);
    const bed=relief(d,seed,primary),water=localWaterLevel(d,primary);
    const wet=waterlineFor(d,primary,bed)<0,sea=wet&&bed<0&&water===0;
    rows.push([s,across,original,bed,water,+wet].join(','));
    if(across===0)center={original,bed,water,wet};
    if(across===-4500)left=sea;
    if(across===4500)right=sea;
    if(s<=0&&original<0&&bed>0)result.offshoreBanks++;
   }
   if(s===6500)result.landing={...center,left,right};
   if(s>0&&left&&right&&center.water>0)result.seaFlanks++;
   if(left&&right&&center.original<0&&center.bed>0&&center.wet)result.raised++;
  }
  result.samples=rows.length-1;
  const path=dir+'/'+encodeURIComponent(name)+'-'+b.id;
  await writeFile(path+'.csv',rows.join('\n')+'\n');
  result.upstream=await upstream(path+'-upstream.csv',seed,primary,b);
  result.sides=await valleySides(path+'-sides.csv',seed,primary,b);
  report.push(result);
  console.log(name,b.id,b.mouth,result.raised,result.offshoreBanks,result.seaFlanks,
   ...['original','bed','water'].map(k=>result.landing[k].toFixed(1)),result.landing.left,result.landing.right,result.upstream);
 }
}
await writeFile(dir+'/summary.json',JSON.stringify({version:WORLD_VERSION,report},null,2));
