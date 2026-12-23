// Hold just the placement callbacks until the camera has reversed. Read
// the first draw after release, before any follow-up repair can run.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/prop-reversal';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 for(const [site,height] of [['Tropical forest',2],['Temperate forest',80],['Vale',240],['land',35]]){
  const row=await page.evaluate(({site,height})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#weather').value='0';
   if(site==='Vale')p.watershedScene(site,29597,height,11000);
   else p.galleryPose({site,altitude:height,light:'morning'});
   const shift=(x,y)=>p.shiftTo(x,y,height,{yaw:0,pitch:height===2?.04:Math.PI/2});
   const read=()=>{
    const pixels=new Uint32Array(1920*1080);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer));
    return pixels;
   };
   shift(0,0);
   const initial=p.propsAnchors(),pixels=read(),start=p.stats().props;
   const pending=[],idle=window.requestIdleCallback;
   window.requestIdleCallback=(fn,options)=>{
    if(options?.timeout===16)return pending.push(fn);
    return idle.call(window,fn,options);
   };
   const release=()=>{for(const fn of pending.splice(0))fn({timeRemaining:()=>0});};
   try{
    // Repeated reversals must not accumulate idle work.
    for(let i=0;i<4;i++){
     shift(930,-720);shift(0,0);
    }
    const queued=pending.length;
    release();
    const anchors=p.propsAnchors();
    p.redraw();
    const back=read(),end=p.stats().props,repairs=pending.length;
    let changed=0;
    for(let i=0;i<back.length;i++)if(pixels[i]!==back[i])changed++;
    release();
    // A second move away before the idle deadline should still update.
    shift(930,-720);shift(0,0);shift(-925,0);
    const requeued=pending.length;
    release();
    const partial=p.propsAnchors(),remaining=pending.length;
    // Cancel ongoing scans before replacing the target completely.
    shift(930,-720);shift(0,0);
    release();
    const cancelled=p.propsAnchors();
    // Change to a nearby window while a forest scan is underway.
    // Its cells can seed the next job, but it must never reach the GPU.
    shift(-525,0);
    release();
    shift(-925,0);
    let slices=0;
    const forest=new Set();
    while(pending.length&&++slices<500){
     release();
     forest.add(p.propsAnchors().forest[0]);
    }
    return {start,end,initial,anchors,latest:p.propsAnchors(),changed,queued,repairs,requeued,partial,remaining,cancelled,slices,forest:[...forest],error:gl.getError()};
   }finally{window.requestIdleCallback=idle;}
  },{site,height});
  results.push({site,height,...row});
  console.log(site,height,row.queued,row.repairs,row.changed,row.start.instances,row.end.instances);
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  assert.equal(r.error,0);assert.ok(r.start.instances>0);
  assert.equal(r.queued,4);
  assert.equal(r.queued,r.requeued);
  assert.equal(r.repairs,0);
  assert.deepEqual(r.anchors,r.initial);
  assert.deepEqual(r.start,r.end);
  assert.equal(r.changed,0);
  assert.ok(r.remaining>0&&r.remaining<=r.queued);
  assert.ok(r.slices>1&&r.slices<500);
  assert.deepEqual(r.partial.forest,r.initial.forest);
  assert.deepEqual(r.cancelled.forest,r.initial.forest);
  assert.deepEqual(r.forest,[0,-920]);
  assert.deepEqual(r.latest.forest,[-920,0]);
  assert.deepEqual(r.latest.grove,[-936,0]);
  assert.deepEqual(r.latest.stone,[-900,0]);
  assert.deepEqual(r.latest.grass,[-928,0]);
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
