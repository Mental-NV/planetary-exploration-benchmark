// Reproject the same world points on both sides of each recorded terrain
// change. Include occluded candidates so an occlusion cannot hide a jump.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=pathToFileURL(resolve(process.env.PLANET_SOURCE??'.','src')+'/');
const {dot,RADIUS,scale,seedFromText}=await import(new URL('world.js',root));
const {relief}=await import(new URL('landing.js',root));
const {WORLD_VERSION,basinForSeed,watershedDirection,riverCenter,riverHalfWidth,riverSurface,waterlineFor}=
 await import(new URL('inland-water.js',root));
const dir=process.env.PLANET_EVIDENCE??'evidence/tracks';

export function landmarks(seed,legacy=false){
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
 // A submerged bed can be hundreds of metres below the visible surface.
 // Require dry ground at the summit and both flanks. Keep historical
 // sighting logs reproducible using their original bed-based anchors.
 let ridge,rank=-Infinity;
 for(let y=b.mouth+7000;y<=b.mouth+30000;y+=500){
  const h=x=>{
   const d=watershedDirection(b,x,y),z=relief(d,seed,b);
   return legacy||waterlineFor(d,b,z)>0?z:NaN;
  };
  for(const sign of [-1,1])for(let i=3;i<=24;i++){
   const x=sign*i*500+stream(y),z=h(x);
   if(!(z>0))continue;
   const drop=z-Math.max(h(x-1000),h(x+1000));
   if(drop>0&&z+2*drop>rank){
    rank=z+2*drop;ridge={...anchor('ridge',x,y,z,2000),drop};
   }
  }
 }
 assert.ok(ridge,'No cross-valley crest');
 return [river('mouth',b.mouth),river('bend',bend),ridge];
}

export function project({point,width},{eye,forward,right,up,lens},[w,h]){
 const ray=point.map((v,i)=>v-eye[i]),z=dot(ray,forward);
 if(z<=0)return null;
 const focal=h/lens;
 const x=w/2+dot(ray,right)*focal/z,y=h/2-dot(ray,up)*focal/z;
 const diameter=focal*width/(RADIUS*Math.hypot(...ray));
 if(x<0||x>=w||y<0||y>=h||diameter<4)return null;
 return [x,y,diameter];
}

// Depth is forward distance in metres. A sloping surface can shift the
// sampled centre by a pixel even when the anchor lies on the triangle.
// Keep missing depth (orbital material) and distant hits separate.
export function sightline(sample,view,height){
 const {expected,clear,partly}=sample;
 assert.equal(clear.cloud,0);
 assert.equal(clear.depth,partly.depth,'weather changed the first surface');
 const tolerance=Math.max(.5,2*expected*view.lens/height);
 const depth=clear.depth===null?'orbital':clear.depth<expected-tolerance?'nearer':
  clear.depth>expected+tolerance?'farther':'aligned';
 const cloud=partly.cloud>=230?'opaque':partly.cloud<=25?'open':'thin';
 return {depth,cloud,tolerance};
}

function visibility(sightings,anchor,size){
 const summary={samples:0,depth:{orbital:0,nearer:0,farther:0,aligned:0},cloud:{opaque:0,open:0,thin:0},
  openAligned:0,canvasChecks:0,maxChannelError:0};
 for(const {samples,view,env} of sightings){
  const sample=samples.find(s=>s.name===anchor.name),pixel=project(anchor,view,size);
  if(!pixel){assert.ok(!sample);continue;}
  assert.equal(env.weatherAmount,.38);
  assert.ok(sample&&pixel.every((v,i)=>Math.abs(v-sample.pixel[i])<1e-6));
  const ray=anchor.point.map((v,i)=>v-view.eye[i]);
  assert.ok(Math.abs(sample.expected-RADIUS*dot(ray,view.forward))<1e-5);
  const {depth,cloud}=sightline(sample,view,size[1]);
  summary.samples++;
  summary.depth[depth]++;summary.cloud[cloud]++;
  if(cloud==='open'&&depth==='aligned')summary.openAligned++;
  for(const pass of [sample.clear,sample.partly]){
   if(!pass.canvas)continue;
   summary.canvasChecks++;
   const error=Math.max(...pass.rgb.map((v,i)=>Math.abs(v-pass.canvas[i])));
   summary.maxChannelError=Math.max(error,summary.maxChannelError);
  }
 }
 return summary;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await main();
async function main(){
 await mkdir(dir,{recursive:true});
 const paths=process.argv.slice(2);
 assert.ok(paths.length,'Pass one or more journey.json files');
 for(const [index,path] of paths.entries()){
  const {seed,revision,stops,log,errors}=JSON.parse(await readFile(path,'utf8'));
  assert.deepEqual(errors,[]);
  if(process.env.PLANET_VISIBILITY==='1')assert.ok(log.sightings?.length,'Missing visibility observations');
  assert.equal(stops.at(-1).name,'orbit');
  for(const s of stops){
   assert.equal(s.stats.worldVersion,WORLD_VERSION);
   assert.deepEqual(s.stats.resolution,[1920,1080]);
  }
  const size=stops[0].stats.resolution;
  const tracks=landmarks(seedFromText(seed),!log.dryRidges).map(anchor=>{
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
   const seen=log.sightings&&visibility(log.sightings,anchor,size);
   if(seen){
    console.log(seed,anchor.name,JSON.stringify(seen));
    assert.ok(seen.samples>0&&seen.canvasChecks>0&&seen.maxChannelError<=1,'Missing or inaccurate visibility measurements');
   }
   return {anchor,points,swaps,seen};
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
}
