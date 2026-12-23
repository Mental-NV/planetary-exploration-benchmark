// Compare the saved geometry passes, independently of the color composite.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sites} from './ridge-sites.mjs';

const root=process.env.PLANET_EVIDENCE??'evidence/ridges';
async function load(quality){
 const read=async file=>JSON.parse(await readFile(root+'/'+quality+'/'+file+'.json','utf8'));
 const fixed=await read('results'),flight=await read('motion');
 assert.deepEqual(fixed.errors,[]);
 assert.deepEqual(flight.errors,[]);
 assert.equal(fixed.browser,flight.browser);
 assert.equal(flight.quality,quality);
 assert.equal(fixed.results.length,sites.length*9);
 const near=[],far=[];
 for(const r of fixed.results){
  assert.equal(r.quality,quality);
  assert.deepEqual([r.width,r.height,r.error],[1920,1080,0]);
  const {seed,phase,alt}=r;
  near.push({seed,phase,alt,...r.near});
  far.push({seed,phase,alt,...r.far});
 }
 const motion=flight.results.filter(r=>r.mask);
 assert.equal(motion.length,6+97);
 for(const r of motion)assert.equal(r.error,0);
 return {browser:fixed.browser,seed:flight.seed,site:flight.site,near,far,motion};
}

function compare(rows,control){
 const shifts=[];
 for(const [index,row] of rows.entries()){
  const ref=control[index];
  for(const key of ['seed','phase','alt','pose','env'])assert.deepEqual(row[key],ref[key],key+' at '+index);
  for(const layer of [row,ref]){
   assert.equal(layer.holes,0);
   assert.equal(layer.top.length,1920);
   assert.ok(layer.top.every(y=>y>0&&y<1080));
  }
  row.top.forEach((y,x)=>shifts.push(Math.abs(y-ref.top[x])));
 }
 shifts.sort((a,b)=>a-b);
 return {columns:shifts.length,p95:shifts[Math.ceil(.95*shifts.length)-1],max:shifts.at(-1),over2:shifts.filter(n=>n>2).length};
}

const high=await load('high');
for(const quality of ['low','medium','ultra']){
 const candidate=await load(quality);
 for(const key of ['browser','seed','site'])assert.deepEqual(candidate[key],high[key]);
 for(const pass of ['near','far','motion']){
  const result=compare(candidate[pass],high[pass]);
  console.log(JSON.stringify({quality,pass,...result}));
  if(result.over2)process.exitCode=1;
 }
}
