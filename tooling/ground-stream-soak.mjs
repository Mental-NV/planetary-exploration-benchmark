import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {swapGapOverlap} from './stream-gap.mjs';
import {observeGL} from './gl-observer.mjs';
const resources=process.env.PLANET_WALK_RESOURCES==='1';
const count=Number(process.env.PLANET_WALK_SWAPS??12);
assert.ok(Number.isInteger(count)&&count>=2&&count<=30);
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:520,height:340}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 if(resources)await page.addInitScript(observeGL);
 if(process.env.PLANET_WALK_NO_WORKER==="1")await page.addInitScript(()=>{window.Worker=undefined;});
 if(process.env.PLANET_WALK_FAIL_WORKER==="module")await page.route("**/ground-worker.js",route=>route.fulfill({
  contentType:"text/javascript",body:"throw new Error('QA worker module failure');"
 }));
 if(process.env.PLANET_WALK_FAIL_WORKER==="1")await page.addInitScript(()=>{window.Worker=class{constructor(){throw new Error("QA worker initialization failure");}};});
 await page.goto('http://127.0.0.1:4173/?qa'+(process.env.PLANET_WALK_MOUNTAIN==='1'?'#mountain':''));
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 await page.evaluate(()=>{
  document.querySelector('#quality').value='low';
  document.querySelector('#weather').value='0';
  if(location.hash==='#mountain')window.planetProbe.mountainScene(2);
  window.planetProbe.walkTo(31,0);
  window.planetProbe.streamTrace(true);
 });
 const initial=resources?await page.evaluate(()=>window.resourceSnapshot()):null;
 await page.keyboard.press('h');
 await page.mouse.move(260,170);
 await page.mouse.wheel(0,-1200);
 await page.keyboard.down('Shift');
 await page.keyboard.down('a');
 const swaps=[], allocations=[];
 for(let i=0;i<count;i++){
  const prior=swaps.at(-1)?.nextView.eye??null;
  await page.waitForFunction(prior=>{
   const swap=window.planetProbe.lastSwap();
   return swap?.walking&&swap.moving&&(!prior||swap.nextView.eye.some((v,i)=>v!==prior[i]));
  },prior,{timeout:60000});
  const {swap,clearance}=await page.evaluate(()=>({swap:window.planetProbe.lastSwap(),clearance:window.planetProbe.eyeClearance()}));
  assert.ok(Math.abs(clearance-2)<.001,clearance);
  for(const axis of ['forward','right','up'])
   assert.ok(Math.hypot(...swap.priorView[axis].map((v,i)=>v-swap.nextView[axis][i]))<1e-6);
  const errorM=Math.hypot(...swap.priorView.eye.map((v,i)=>v-swap.nextView.eye[i]))*6371000;
  assert.ok(errorM<=.12001&&swap.oldX>=32,JSON.stringify({errorM,swap}));
  assert.equal(swap.correction,0);
  swaps.push({...swap,errorM,clearance});
  if(resources){
   // Sample at the accepted boundary, not during arbitrary idle uploads.
   const snapshot=await page.evaluate(()=>window.resourceSnapshot());
   assert.equal(snapshot.losses,0);
   assert.equal(snapshot.incomplete,0);
   allocations.push(snapshot);
  }
 }
 await page.keyboard.up('a');
 await page.keyboard.up('Shift');
 const trace=await page.evaluate(()=>window.planetProbe.streamTrace());
 const stopped=await page.evaluate(()=>{
  const c=document.querySelector('canvas'),gl=c.getContext('webgl2');
  return {dimensions:[c.width,c.height],error:gl.getError(),lost:gl.isContextLost()};
 });
 assert.equal(stopped.error,0);assert.equal(stopped.lost,false);
 assert.ok(trace.swaps.length>=count&&trace.swaps.every(x=>x.walking));
 // Adjacent frame callbacks may be separated by CPU work or software rendering.
 // Include the first draw in the swap window even though its entry splits a gap.
 const gaps={swap:[],other:[],swapOverlap:[]};
 for(let i=1;i<trace.frames.length;i++){
  const lo=trace.frames[i-1].now,hi=trace.frames[i].now;
  const overlap=swapGapOverlap(lo,hi,trace.swaps);
  if(hi>lo)gaps[overlap?'swap':'other'].push(hi-lo);
  if(overlap)gaps.swapOverlap.push(overlap);
 }
 function stats(values){
  const v=[...values].sort((a,b)=>a-b);
  return {count:v.length,median:v[Math.floor(v.length/2)]??null,max:v.at(-1)??null};
 }
 assert.match(await page.locator('#telemetry').textContent(),/GROUND/);
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>!window.planetProbe.nav().grounded&&window.planetProbe.eyeClearance()>2.2);
 await page.keyboard.up('Space');
 if(resources){
  // Foliage counts vary along a route. Compare handle counts after idle
  // and total storage only at the exact same seed, site and camera.
  const stoppedAllocation=await page.evaluate(async()=>{
   await new Promise(r=>setTimeout(r,1200));return window.resourceSnapshot();
  });
  assert.deepEqual(stoppedAllocation.live,initial.live);
  assert.equal(stoppedAllocation.bytes.texture,initial.bytes.texture);
  await page.keyboard.press('r');
  const canonical=await page.evaluate(()=>{
   const p=window.planetProbe;
   if(location.hash==='#mountain')p.mountainScene(2);
   p.walkTo(31,0);
   return window.resourceSnapshot();
  });
  assert.deepEqual(canonical.live,initial.live);
  assert.deepEqual(canonical.bytes,initial.bytes);
  assert.equal(canonical.losses,0);assert.equal(canonical.incomplete,0);
  allocations.push(stoppedAllocation,canonical);
 }
 assert.ok(trace.frames.length>10);
 assert.ok(trace.frames.every(frame=>frame.clearance===2));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({swaps,framesAt2m:trace.frames.length,refusals:trace.refusals,lift:true,errors,stopped,initial,allocations,gaps:{swap:stats(gaps.swap),other:stats(gaps.other),swapOverlap:stats(gaps.swapOverlap),commitAndProps:stats(trace.swaps.map(s=>s.propsDone-s.start)),swapAndDraw:stats(trace.swaps.map(s=>s.done-s.start))}}));
} finally { await browser.close(); }
