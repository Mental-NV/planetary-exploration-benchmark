// Fly through a known stand and reverse along the same bearing. Compare
// actual uploaded trees with their identities at the centre of the route.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {recordCanvas} from './canvas-clip.mjs';
import {BIOMES} from '../src/biomes.js';
import {trees} from '../src/tree-mesh.js';
import {visibleAt,propBands} from '../src/surface-props.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/forest-flight';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],runs=[];
async function setup({site,altitude,trees,ranges}){
 const {fromGeo,dot,unit,RADIUS,seedFromText}=await import('/src/world.js');
 const {landingFrame,relief}=await import('/src/landing.js');
 const {rebaseHeading,relativeToWorld}=await import('/src/navigation.js');
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 document.querySelector('#adapt').checked=false;
 document.querySelector('#weather').value='0';
 const seed=seedFromText(document.querySelector('#seed').value);
 const options={site,altitude,yaw:Math.PI/2,pitch:altitude===100?.26:1.04,light:'morning'};
 const {lat,lon}=p.galleryPose(options);
 const frame=landingFrame(fromGeo(lat,lon)),origin=relief(frame.d,seed);
 const key=([kind,,,,size,,rnd])=>[kind,size,rnd].join('/');
 const refs=new Map();
 // Reference a central strip. A crown may be near enough for the
 // shader and inside the frustum yet still occluded by another tree.
 for(const row of p.propInstances(480)){
  const [kind,x,y,z,size,yaw,rnd]=row;
  if(!trees.includes(kind)||Math.abs(y)>180||Math.abs(x)>350||altitude>=ranges[kind])continue;
  const phase=Math.fround(rnd*23);
  if(refs.has(key(row)))throw Error('Ambiguous reference tree');
  refs.set(key(row),{kind,yaw,point:relativeToWorld(frame,origin,x,y,z),
   range:ranges[kind]*(.84+.16*(phase-Math.floor(phase))),legs:[0,0]});
 }
 p.galleryPose({...options,eastOffset:-2200});
 p.streamTrace(true);
 const stats=p.stats(),out=window.traverse={size:refs.size,stats,checks:0,missing:0,updates:0,swaps:0,
  maxOffset:0,maxAngle:0,visible:0,steps:[],sources:[],frames:0,leg:0,extent:-Infinity};
 let signature,actual,previous=0;
 const read=(geo)=>{
  const local=landingFrame(fromGeo(...geo)),datum=relief(local.d,seed);
  const loaded=new Set();
  for(const row of p.propInstances(5000)){
   const [kind,x,y,z,,yaw]=row;
   if(!trees.includes(kind))continue;
   const id=key(row),ref=refs.get(id);
   if(!ref)continue;
   const dir=unit(relativeToWorld(local,datum,x,y,z)),original=unit(ref.point);
   const shift=RADIUS*Math.hypot(...dir.map((v,i)=>v-original[i]));
   const delta=rebaseHeading(local,frame,Math.PI/2-yaw)-Math.PI/2+ref.yaw;
   out.maxOffset=Math.max(out.maxOffset,shift);
   out.maxAngle=Math.max(out.maxAngle,Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))));
   if(loaded.has(id))throw Error('Duplicate tree in placement buffers');
   loaded.add(id);
  }
  return loaded;
 };
 let priorSwap=p.lastSwap();
 function observe(now){
  if(out.stop)return;
  const {eye,forward,right,up,lens}=p.view(),x=RADIUS*dot(eye,frame.east);
  const anchors=p.propsAnchors(),nav=p.nav();
  const next=JSON.stringify([nav.geo,anchors.forest,anchors.grove]);
  const changed=signature!==next;
  out.frames++;
  out.x=x;out.extent=Math.max(x,out.extent);
  if(p.lastSwap()!==priorSwap){priorSwap=p.lastSwap();out.swaps++;out.sources.push(priorSwap.propSources);}
  if(changed){
   actual=read(nav.geo);out.updates++;signature=next;
  }
  if(changed||now-previous>=90){
   previous=now;
   let visible=0,fading=0,near=0,missing=0;
   for(const [id,ref] of refs){
    const delta=ref.point.map((v,i)=>v-RADIUS*eye[i]),distance=Math.hypot(...delta);
    // Allow four metres for differing support heights at the fade limit.
    if(distance>=ref.range-4)continue;
    near++;
    if(!actual.has(id)){missing++;continue;}
    const depth=dot(delta,forward);
    if(depth<=0||Math.abs(dot(delta,right))>=depth*lens*8/9||Math.abs(dot(delta,up))>=depth*lens*.5)continue;
    visible++;
    const fade=distance>ref.range*.76;
    if(fade)fading++;
    ref.legs[out.leg]|=fade?1:2;
   }
   out.steps.push({ms:now,x,alt:nav.alt,changed,near,visible,fading,missing,leg:out.leg});
   out.missing+=missing;out.checks+=near;out.visible+=visible;
  }
  requestAnimationFrame(observe);
 }
 window.endTraverse=()=>{
  out.stop=true;
  const both=[...refs.values()].filter(r=>r.legs.every(v=>v===3));
  out.commits=p.streamTrace('stop').swaps.map(s=>({ms:s.propsDone-s.start,draw:s.done-s.start}));
  out.through=both.length;
  out.kinds=[...new Set(both.map(r=>r.kind))];
  out.glError=gl.getError();
  return out;
 };
 requestAnimationFrame(observe);
}
try{
 for(const site of [BIOMES.temperate,BIOMES.tropical])for(const altitude of (process.env.PLANET_HEIGHTS??'100,1000').split(',').map(Number)){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.goto(demoURL+'?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  await page.keyboard.press('h');
  const tag=site.split(' ')[0]+'-'+altitude;
  await page.evaluate(setup,{site,altitude,trees,ranges:visibleAt});
  await page.mouse.move(960,540);
  if(altitude===100)await page.mouse.wheel(0,-1100);
  const finish=process.env.PLANET_CLIPS==='1'?await recordCanvas(page,dir+'/'+tag+'.webm'):null;
  try{
   await page.keyboard.down('w');
   await page.keyboard.press('p');
   await page.waitForFunction(()=>window.traverse.x>2200,null,{timeout:55000});
   await page.keyboard.up('w');
   await page.keyboard.down('s');
   await page.evaluate(()=>{window.traverse.leg=1;});
   await page.waitForFunction(()=>window.traverse.x< -2200,null,{timeout:55000});
   await page.keyboard.up('s');
   await page.keyboard.press('p');
  }finally{if(finish)await finish();}
  const {stats,steps,...summary}=await page.evaluate(()=>window.endTraverse());
  if(altitude===1000){
   // Follow a late swap with a boosted manual descent. A deferred
   // placement must be ready by the time the renderer can draw it.
   await page.evaluate(bands=>{
    const p=planetProbe,log=window.descent={start:p.propsAnchors(),ready:{},missed:[],frames:0};
    function inspect(){
     const {alt}=p.nav(),anchors=p.propsAnchors();
     log.frames++;
     for(const [key,{range}] of Object.entries(bands)){
      if(anchors[key])log.ready[key]??=alt;
      else if(alt<=range)log.missed.push({key,alt});
     }
     if(alt>60)requestAnimationFrame(inspect);
     else log.end=alt;
    }
    inspect();
   },propBands);
   await page.keyboard.down('Control');
   await page.keyboard.down('Shift');
   await page.keyboard.press('p');
   await page.waitForFunction(()=>window.descent.end<=60);
   await page.keyboard.up('Shift');
   await page.keyboard.up('Control');
   summary.descent=await page.evaluate(()=>window.descent);
  }
  await page.close();
  console.log(tag,summary.swaps,summary.through,summary.missing,summary.commits.map(c=>c.ms.toFixed(1)));
  runs.push({tag,stats,steps,...summary});
  assert.equal(stats.quality,'high');assert.deepEqual(stats.resolution,[1920,1080]);
  assert.equal(summary.glError,0);
  assert.equal(summary.commits.length,summary.swaps);
  assert.ok(summary.extent>2200&&summary.x< -2200);
  assert.ok(summary.swaps>=2&&summary.updates>=5&&summary.through>0);
  assert.ok(steps.every(s=>Math.abs(s.alt-altitude)<.01));
  if(process.env.PLANET_RECORD!=='1'){
   assert.equal(summary.missing,0);
   assert.ok(summary.maxOffset<.05&&summary.maxAngle<1e-5);
   if(summary.descent){
    assert.deepEqual(summary.descent.missed,[]);
    if(process.env.PLANET_EXPECT_DEFER==='1')assert.ok(Object.values(summary.descent.start).includes(null));
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,runs}));
 await browser.close();
}
