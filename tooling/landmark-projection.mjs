// Reproject the same world points on both sides of each recorded terrain
// change. Include occluded candidates so an occlusion cannot hide a jump.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=pathToFileURL(resolve(process.env.PLANET_SOURCE??'.','src')+'/');
const {dot,RADIUS,scale,seedFromText}=await import(new URL('world.js',root));
const {relief}=await import(new URL('landing.js',root));
const {WORLD_VERSION,basinForSeed,watershedDirection,riverCenter,riverHalfWidth,riverSurface}=
 await import(new URL('inland-water.js',root));
const dir=process.env.PLANET_EVIDENCE??'evidence/tracks';

function landmarks(seed){
 const b=basinForSeed(seed);
 const stream=y=>riverCenter(b,y);
 function anchor(name,x,y,height,width){
  const d=watershedDirection(b,x,y);
  return {name,x,y,height,width,point:scale(d,1+height/RADIUS)};
 }
 const river=(name,y)=>anchor(name,stream(y),y,riverSurface(b,y),2*riverHalfWidth(b,y));
 // Greatest change in heading in the next 8 km upstream of the pin.
 let bend=0,turn=-1;
 for(let y=b.mouth+6500;y<=b.mouth+14500;y+=100){
  const angle=x=>Math.atan2(stream(x+250)-stream(x),250);
  const a=Math.abs(angle(y)-angle(y-250));
  if(a>turn){turn=a;bend=y;}
 }
 // Find a local cross-valley crest with a measured drop on both flanks.
 let ridge,rank=-Infinity;
 for(let y=b.mouth+7000;y<=b.mouth+30000;y+=500){
  const h=x=>relief(watershedDirection(b,x,y),seed,b);
  for(const sign of [-1,1])for(let i=3;i<=24;i++){
   const x=sign*i*500+stream(y),z=h(x);
   if(z<=0)continue;
   const drop=z-Math.max(h(x-1000),h(x+1000));
   if(drop>0&&z+2*drop>rank){
    rank=z+2*drop;ridge={...anchor('ridge',x,y,z,2000),drop};
   }
  }
 }
 assert.ok(ridge,'No cross-valley crest');
 return [river('mouth',b.mouth),river('bend',bend),ridge];
}

function project({point,width},{eye,forward,right,up,lens},[w,h]){
 const ray=point.map((v,i)=>v-eye[i]),z=dot(ray,forward);
 if(z<=0)return null;
 const focal=h/lens;
 const x=w/2+dot(ray,right)*focal/z,y=h/2-dot(ray,up)*focal/z;
 const diameter=focal*width/(RADIUS*Math.hypot(...ray));
 if(x<0||x>=w||y<0||y>=h||diameter<4)return null;
 return [x,y,diameter];
}

await mkdir(dir,{recursive:true});
const paths=process.argv.slice(2);
assert.ok(paths.length,'Pass one or more journey.json files');
for(const [index,path] of paths.entries()){
 const {seed,revision,stops,log,errors}=JSON.parse(await readFile(path,'utf8'));
 assert.deepEqual(errors,[]);
 assert.equal(stops.at(-1).name,'orbit');
 for(const s of stops){
  assert.equal(s.stats.worldVersion,WORLD_VERSION);
  assert.deepEqual(s.stats.resolution,[1920,1080]);
 }
 const size=stops[0].stats.resolution;
 const tracks=landmarks(seedFromText(seed)).map(anchor=>{
  const sample=v=>project(anchor,v,size);
  const points=[],swaps=[];
  for(const {now,view,phase,nav} of log.samples){
   const pixel=sample(view);
   if(pixel)points.push({now,phase,alt:nav.alt,pixel});
  }
  for(const {now,phase,priorView,nextView} of log.swaps){
   const a=sample(priorView),b=sample(nextView);
   if(a||b)swaps.push({now,phase,a,b,delta:a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):null});
  }
  return {anchor,points,swaps};
 });
 const pairs=tracks.flatMap(t=>t.swaps).filter(s=>s.delta!==null);
 const max=pairs.length?Math.max(...pairs.map(s=>s.delta)):null;
 const result={path,seed,revision,worldVersion:WORLD_VERSION,samples:log.samples.length,replacements:log.swaps.length,
  pairs:pairs.length,max,tracks};
 await writeFile(join(dir,'tracks-'+index+'.json'),JSON.stringify(result));
 console.log(seed,revision,result.samples,result.replacements,tracks.map(t=>t.points.length).join('/'),pairs.length,max);
 assert.ok(tracks.every(t=>t.points.length>0),'Missing landmark projection');
 assert.ok(pairs.length&&max<=2,'Projected displacement above tolerance or no pairs');
}
