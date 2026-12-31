import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,forkCenter,riverCenter,watershedDirection,WORLD_VERSION} from '../src/inland-water.js';
import {dot,seedFromText} from '../src/world.js';
import {landingFrame} from '../src/landing.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/shoreline';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const group=process.env.PLANET_SHORES??'flight';
 assert.ok(['flight','all','springs','inland','survey','forks','sweep'].includes(group),'Unknown PLANET_SHORES group');
 const all=group!=='flight',sweep=group==='sweep';
 const quality=process.env.PLANET_QUALITY??'high';
 const heights=sweep?Array.from({length:49},(_,i)=>16000-250*i):[15500,10000,4500];
 const reference=['Aster','Voyager','Night','123'],survey=['Survey-f82229cb90','Survey-c56a77f85c'];
 const seeds=sweep?['123','Voyager']:group==='survey'?survey:['inland','forks'].includes(group)?[...reference,...survey]:all?reference:['Aster'];
 const sites=seeds.flatMap(seed=>{
  const primary=basinForSeed(seedFromText(seed));
  const basins=sweep?[seed==='123'?primary:primary.secondary]:all?[primary,primary.secondary]:[primary];
  return basins.flatMap(b=>{
   const y=b.mouth+6500;
   const frame=landingFrame(watershedDirection(b,riverCenter(b,y),y));
   const outlet=watershedDirection(b,riverCenter(b,b.mouth),b.mouth);
   const yaw=Math.atan2(dot(outlet,frame.east),dot(outlet,frame.north));
   const coast={seed,basin:b.id,y,yaw,phases:sweep?['mouth']:all?['survey','mouth']:['descent','ascent','survey']};
   const head={seed,basin:b.id,y:2.4*b.length+b.glaciation*b.terminus-850,phases:[group==='survey'?'head':'survey']};
   if(group==='forks')return [{seed,basin:b.id,y:-31000,x:forkCenter(b,-31000),phases:['fork']}];
   if(group==='inland')return [{seed,basin:b.id,y:-b.length,phases:['spillway']},
    {seed,basin:b.id,y:b.junction,phases:['junction']}];
   return group==='survey'?[coast,head]:[group==='springs'?head:coast];
  });
 });
 for(const masks of (sweep?[true]:[true,false])){
  await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1'+(masks?'&edges':''));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  await page.keyboard.press('h');
  await page.evaluate(()=>{
   for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
   document.querySelector('#vegetation').checked=false;
  });
  for(const {seed,basin,x,y,yaw,phases} of sites){
   await page.evaluate(([seed,quality])=>{
    document.querySelector('#quality').value=quality;
    document.querySelector('#seed').value=seed;
    document.querySelector('#regenerate').click();
   },[seed,quality]);
   if(all)await page.evaluate(([id,y,x])=>planetProbe.watershedScene(id,y,4500,x),[basin,y,x]);
   for(const phase of phases){
    if(!all)await page.evaluate(([id,y,h])=>planetProbe.watershedScene(id,y,h),[basin,y,phase==='survey'?4500:250]);
    for(const alt of heights)for(const mode of masks?['far','near']:['normal']){
     const sample=await page.evaluate(async({alt,phase,mode,yaw})=>{
      const {extractEdges,edgeDistance}=await import('/tooling/edge-distance.js');
      const gl=document.querySelector('#sky').getContext('webgl2');
      const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
      if(phase==='mouth')planetProbe.shiftTo(0,0,alt,{yaw,pitch:Math.atan2(alt,6500)});
      const state=planetProbe.horizonScene(alt,mode,['descent','ascent'].includes(phase)?phase:'survey');
      state.phase=phase;
      const result={state,pose:planetProbe.view(),env:planetProbe.environment(),stats:planetProbe.stats()};
      if(mode!=='normal'){
       const pixels=new Uint8Array(4*w*h);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
       if(phase==='fork'&&pixels[4*((h/2)*w+w/2)+2]<=100)throw Error('Missing water at the surveyed fork centre');
       const edges=extractEdges(pixels,w,h);
       if(mode==='far')window.farEdges=edges;
       else for(const key of ['shore','horizon']){
        const a=window.farEdges[key],b=edges[key];
        result[key]={farToNear:edgeDistance(a,b,w,h),nearToFar:edgeDistance(b,a,w,h)};
       }
      }
      result.error=gl.getError();
      return result;
     },{alt,phase,mode,yaw});
     Object.assign(sample.state,{seed,basin,y});
     assert.equal(sample.error,0);
     assert.deepEqual(sample.stats.resolution,[1920,1080]);
     assert.equal(sample.stats.quality,quality);
     assert.equal(sample.stats.worldVersion,WORLD_VERSION);
     if(mode!=='far'){
      const far=samples.find(s=>s.state.phase===phase&&s.state.alt===alt&&s.state.seed===seed&&s.state.basin===basin);
      assert.deepEqual(sample.pose,far.pose);
      assert.deepEqual(sample.env,far.env);
     }
     if(mode==='near')console.log(seed,basin,phase,alt,'shore',sample.shore.farToNear.max,sample.shore.nearToFar.max,
      'horizon',sample.horizon.farToNear.max,sample.horizon.nearToFar.max);
     samples.push(sample);
     const prefix=all?seed+'-'+basin+'-':'';
     if(!sweep||alt%3000===0)await page.screenshot({path:dir+'/'+prefix+phase+'-'+alt+'-'+mode+'.png'});
    }
   }
  }
 }
 assert.deepEqual(errors,[]);
 for(const {state,shore,horizon} of samples.filter(s=>s.shore)){
  for(const [name,edges] of Object.entries({shore,horizon})){
   const required=name==='shore'?all||state.phase==='survey'||state.alt===4500:!all&&state.phase!=='survey';
   if(!required&&!edges.farToNear.count&&!edges.nearToFar.count)continue;
   for(const [direction,d] of Object.entries(edges)){
    assert.ok(d.max!==null&&d.max<=2,JSON.stringify({name,state,direction,d}));
   }
  }
 }
}finally{
 await writeFile(dir+'/measurements.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
