const chromium=process.env.PLANET_CHROMIUM?null:(await import('@sparticuz/chromium')).default;
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,open,writeFile} from 'node:fs/promises';
import {swapGapOverlap} from './stream-gap.mjs';
import {flightCadence} from './flight-cadence.mjs';
import {observeGL} from './gl-observer.mjs';
const resources=process.env.PLANET_WALK_RESOURCES==='1';
const pace=process.env.PLANET_WALK_PACE??'stress';
assert.ok(['normal','stress'].includes(pace),'Unknown walking pace; use normal or stress');
const stress=pace==='stress';
const traceMode=process.env.PLANET_TRACE==='1';
const fixed1080=process.env.PLANET_FIXED_1080==='1';
const out=process.env.PLANET_EVIDENCE??'/tmp/aster-walk';
const count=Number(process.env.PLANET_WALK_SWAPS??(traceMode?3:12));
const width=Number(process.env.PLANET_VIEWPORT_WIDTH??520),height=Number(process.env.PLANET_VIEWPORT_HEIGHT??340);
const quality=process.env.PLANET_QUALITY??'low';
const weather=process.env.PLANET_WEATHER??'0';
assert.ok(['0','.38','.72','1'].includes(weather),'Unknown weather option');
const native=process.env.PLANET_CHROMIUM;
assert.ok(['low','medium','high','ultra'].includes(quality),'Unknown graphics preset');
if(traceMode)assert.ok(!resources&&!process.env.PLANET_WALK_NO_WORKER&&!process.env.PLANET_WALK_FAIL_WORKER,
 'trace a normal walk without extra resource instrumentation or failure injection');

assert.ok(Number.isInteger(count)&&count>=2&&count<=30);
const browser=await playwright.launch(native?{executablePath:native,args:[],headless:process.env.PLANET_HEADLESS==='1'}:{executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:Number(process.env.PLANET_DPR??1)});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 if(resources)await page.addInitScript(observeGL);
 if(process.env.PLANET_WALK_NO_WORKER==="1")await page.addInitScript(()=>{window.Worker=undefined;});
 if(process.env.PLANET_WALK_FAIL_WORKER==="module")await page.route("**/ground-worker.js",route=>route.fulfill({
  contentType:"text/javascript",body:"throw new Error('QA worker module failure');"
 }));
 if(process.env.PLANET_WALK_FAIL_WORKER==="1")await page.addInitScript(()=>{window.Worker=class{constructor(){throw new Error("QA worker initialization failure");}};});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa'+(fixed1080?'&fixed1080=1':'')+(traceMode?'&traceWalk=1':'')+(process.env.PLANET_WALK_MOUNTAIN==='1'?'#mountain':''));
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 await page.evaluate(({quality,weather,traceMode})=>{
  document.querySelector('#quality').value=quality;
  document.querySelector('#weather').value=weather;
  if(location.hash==='#mountain')window.planetProbe.mountainScene(2);
  window.planetProbe.walkTo(31,0);
  if(!traceMode)window.planetProbe.streamTrace(true);
 },{quality,weather,traceMode});
 const initial=resources?await page.evaluate(()=>window.resourceSnapshot()):null;
 await page.keyboard.press('h');
 await page.mouse.move(Math.floor(width/2),Math.floor(height/2));
 if(stress)await page.mouse.wheel(0,-1200);
 const speedScale=stress?6:1;
 await page.waitForFunction(expected=>window.planetProbe.nav().speedScale===expected,speedScale,{timeout:5000});
 const config=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2'), ext=g.getExtension('WEBGL_debug_renderer_info');
  return {framebuffer:[g.drawingBufferWidth,g.drawingBufferHeight],
    viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,quality:document.querySelector('#quality').value,weather:document.querySelector('#weather').value,
    seed:document.querySelector('#seed').value,browser:navigator.userAgent,
    renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)};
 });
 assert.equal(config.quality,quality);
 assert.equal(config.weather,weather);
 if(fixed1080)assert.deepEqual(config.framebuffer,[1920,1080]);
 const cdp=traceMode?await browser.newBrowserCDPSession():null;
 if(cdp){
  await page.bringToFront();
  assert.equal(await page.evaluate(()=>document.visibilityState),'visible');
  await cdp.send('Tracing.start',{transferMode:'ReturnAsStream',traceConfig:{recordMode:'recordUntilFull',includedCategories:[
   'blink.user_timing','devtools.timeline','disabled-by-default-devtools.timeline.frame','cc','viz'] }});
  await page.evaluate(()=>{
   performance.mark('aster:walk:start');window.planetProbe.streamTrace(true);
   window.walkFrames=[];
   const collect=ms=>{
    if(!window.walkFrames)return;
    window.walkFrames.push({ms,foreground:document.hasFocus()&&!document.hidden});
    requestAnimationFrame(collect);
   };
   requestAnimationFrame(collect);
  });
 }
 if(stress)await page.keyboard.down('Shift');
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
 if(stress)await page.keyboard.up('Shift');
 let measuredWalk=null;
 if(cdp){
  measuredWalk=await page.evaluate(()=>{
   performance.mark('aster:walk:stop');
   const callbacks=window.walkFrames;window.walkFrames=null;
   return {callbacks,trace:window.planetProbe.streamTrace('stop'),marks:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('aster:walk:')).map(m=>({name:m.name,ms:m.startTime}))};
  });
  const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');
  const {stream,dataLossOccurred}=await done;
  assert.ok(stream);
  assert.equal(!!dataLossOccurred,false,'Chrome trace buffer overflow');
  await mkdir(out,{recursive:true});
  const file=await open(out+'/chrome-walk-trace.json','w');
  try{while(true){
   const {data,base64Encoded,eof}=await cdp.send('IO.read',{handle:stream,size:1_048_576});
   await file.write(Buffer.from(data,base64Encoded?'base64':'utf8'));
   if(eof)break;
  }}finally{await file.close();await cdp.send('IO.close',{handle:stream});}
 }
 const trace=measuredWalk?.trace??await page.evaluate(()=>window.planetProbe.streamTrace());
 const stopped=await page.evaluate(()=>{
  const c=document.querySelector('canvas'),gl=c.getContext('webgl2');
  return {dimensions:[c.width,c.height],error:gl.getError(),lost:gl.isContextLost()};
 });
 if(fixed1080)assert.deepEqual(stopped.dimensions,[1920,1080]);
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
 const marks=measuredWalk?.marks??[];
 if(traceMode){
  assert.equal(marks.filter(m=>m.name.endsWith(':draw-submitted')).length,trace.swaps.length);
  assert.equal(marks.length,2+3*trace.swaps.length);
  assert.equal(trace.droppedSamples,0,'walk trace incomplete: render-entry sample limit exceeded');
 }
 const result={config,marks,pace,speedScale,boost:stress,nominalSpeedMps:4.7*speedScale*(stress?2.3:1),
  measuredTangentSpeedMps:stats(trace.frames.map(f=>f.tangentSpeedMps)),framesOmitted:trace.droppedSamples,revision:process.env.PLANET_REVISION??'working-tree',swaps,framesAt2m:trace.frames.length,refusals:trace.refusals,lift:true,errors,stopped,initial,allocations,gaps:{swap:stats(gaps.swap),other:stats(gaps.other),swapOverlap:stats(gaps.swapOverlap),commitAndProps:stats(trace.swaps.map(s=>s.propsDone-s.start)),swapAndDraw:stats(trace.swaps.map(s=>s.done-s.start))}};
 if(cdp){
  const {callbacks}=measuredWalk;
  result.backgroundSamples=callbacks.filter(s=>!s.foreground).length;
  result.cadence=flightCadence(callbacks.map(({ms})=>({ms,alt:2,phase:'walk'})),'walk');
  await writeFile(out+'/walk-timing.json',JSON.stringify({...result,trace,callbacks},null,2));
 }
 console.log(JSON.stringify(result));
} finally { await browser.close(); }
