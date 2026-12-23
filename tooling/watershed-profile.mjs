// Full transverse sections for the outlet test in docs/test-method.md.
import {mkdir,writeFile} from 'node:fs/promises';
import {seedFromText} from '../src/world.js';
import {relief} from '../src/landing.js';
import {WORLD_VERSION,basinForSeed,localWaterLevel,riverCenter,riverHalfWidth,waterlineFor,watershedDirection} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/watershed';
await mkdir(dir,{recursive:true});
const report=[];
for(const name of ['Aster','Voyager','Night','123']){
 const seed=seedFromText(name),primary=basinForSeed(seed);
 for(const b of [primary,primary.secondary]){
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
  await writeFile(dir+'/'+name+'-'+b.id+'.csv',rows.join('\n')+'\n');
  report.push(result);
  console.log(name,b.id,b.mouth,result.raised,result.offshoreBanks,result.seaFlanks,
   ...['original','bed','water'].map(k=>result.landing[k].toFixed(1)),result.landing.left,result.landing.right);
 }
}
await writeFile(dir+'/summary.json',JSON.stringify({version:WORLD_VERSION,report},null,2));
