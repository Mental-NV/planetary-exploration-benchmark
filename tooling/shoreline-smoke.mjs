import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,WORLD_VERSION} from '../src/inland-water.js';
import {seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/shoreline';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const reed=basinForSeed(seedFromText('Aster'));
 for(const masks of [true,false]){
  await page.goto('http://127.0.0.1:4173/?qa'+(masks?'&edges':''));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  await page.keyboard.press('h');
  await page.evaluate(()=>{
   for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
   document.querySelector('#vegetation').checked=false;
  });
  for(const phase of ['descent','ascent','survey']){
   // The approach looks seaward. Survey the same station straight down to include both banks.
   await page.evaluate(([y,h])=>planetProbe.watershedScene('Reed',y,h),[reed.mouth+6500,phase==='survey'?4500:250]);
   for(const alt of [15500,10000,4500])for(const mode of masks?['far','near']:['normal']){
    const sample=await page.evaluate(async({alt,phase,mode})=>{
     const {extractEdges,edgeDistance}=await import('/tooling/edge-distance.js');
     const gl=document.querySelector('#sky').getContext('webgl2');
     const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
     const state=planetProbe.horizonScene(alt,mode,phase);
     const result={state,pose:planetProbe.view(),env:planetProbe.environment(),stats:planetProbe.stats()};
     if(mode!=='normal'){
      const pixels=new Uint8Array(4*w*h);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const edges=extractEdges(pixels,w,h);
      if(mode==='far')window.farEdges=edges;
      else for(const key of ['shore','horizon']){
       const a=window.farEdges[key],b=edges[key];
       result[key]={farToNear:edgeDistance(a,b,w,h),nearToFar:edgeDistance(b,a,w,h)};
      }
     }
     result.error=gl.getError();
     return result;
    },{alt,phase,mode});
    assert.equal(sample.error,0);
    assert.deepEqual(sample.stats.resolution,[1920,1080]);
    assert.equal(sample.stats.quality,'high');
    assert.equal(sample.stats.worldVersion,WORLD_VERSION);
    if(mode!=='far'){
     const far=samples.find(s=>s.state.phase===phase&&s.state.alt===alt);
     assert.deepEqual(sample.pose,far.pose);
     assert.deepEqual(sample.env,far.env);
    }
    if(mode==='near')console.log(phase,alt,'shore',sample.shore.farToNear.max,sample.shore.nearToFar.max,
     'horizon',sample.horizon.farToNear.max,sample.horizon.nearToFar.max);
    samples.push(sample);
    await page.screenshot({path:dir+'/'+phase+'-'+alt+'-'+mode+'.png'});
   }
  }
 }
 assert.deepEqual(errors,[]);
 for(const {state,shore,horizon} of samples.filter(s=>s.shore)){
  for(const [name,edges] of Object.entries({shore,horizon})){
   const required=name==='shore'?state.phase==='survey'||state.alt===4500:state.phase!=='survey';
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
