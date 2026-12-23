import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {observeGL} from './gl-observer.mjs';
const cycles=Number(process.env.PLANET_SOAK_CYCLES??3);
const minutes=Number(process.env.PLANET_SOAK_MINUTES??0);
const port=Number(process.env.PLANET_PORT??4173);
assert.ok(Number.isInteger(cycles)&&cycles>=1&&cycles<=20);
assert.ok(Number.isFinite(minutes)&&minutes>=0&&minutes<=60);
assert.ok(Number.isInteger(port)&&port>=1&&port<=65535);
const browser=await launchBrowser();
try {
 const page=await browser.newPage({viewport:{width:640,height:400},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.addInitScript(observeGL);
 await page.goto('http://127.0.0.1:'+port+'/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:45000});
 await page.evaluate(()=>{
  const peak=window.terrainPeaks={bytes:0,staging:0,worker:0,heap:0};
  setInterval(()=>{
   const terrain=planetProbe.stats().terrain;
   peak.bytes=Math.max(peak.bytes,terrain.bytes);
   peak.staging=Math.max(peak.staging,Number(terrain.pending));
   peak.worker=Math.max(peak.worker,Number(terrain.workerBusy));
   peak.heap=Math.max(peak.heap,performance.memory?.usedJSHeapSize??0);
  },100);
 });
 const settings=async (quality,weather)=>page.evaluate(([q,w])=>{
  for(const [id,value] of [['quality',q],['weather',w]]){
   const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change'));
  }
 },[quality,weather]);
 const reseed=async seed=>{
  await page.getByLabel('Planet seed').fill(seed);
  await page.getByRole('button',{name:'Regenerate'}).click({timeout:90000});
 };
 const snapshot=async(label)=>{
  const state=await page.evaluate(()=>{
   const c=document.querySelector('canvas'),g=c.getContext('webgl2');
   const lost=g.isContextLost();if(lost)throw Error('WebGL context lost');
   window.planetProbe.redraw();
   const rgba=new Uint8Array(4),pixels=[];
   for(const x of [.2,.5,.82])for(const y of [.12,.51,.86]){
    g.readPixels(Math.floor(x*c.width),Math.floor(y*c.height),1,1,g.RGBA,g.UNSIGNED_BYTE,rgba);
    pixels.push(...rgba.slice(0,3));
   }
   return {loss:lost,buffer:[c.width,c.height],pixels,error:g.getError(),...window.resourceSnapshot(),
    terrain:planetProbe.stats().terrain,terrainPeaks:window.terrainPeaks,heap:performance.memory?.usedJSHeapSize??null};
  });
  assert.equal(state.error,0,label);assert.equal(state.losses,0,label);assert.equal(state.incomplete,0,label);
  assert.ok(Math.max(...state.pixels)>8&&Math.max(...state.pixels)-Math.min(...state.pixels)>=8,label+' blank');
  return state;
 };
 const sameState=async()=>{
  await page.setViewportSize({width:640,height:400});
  await reseed('Aster');
  await settings('low','1');
  await settings('low','0');
  return snapshot('canonical orbit');
 };
 const reached=(name,timeout=90000)=>page.waitForFunction(text=>
  document.documentElement.dataset.rendered==='lost'||document.querySelector('#flight').textContent===text,name,{timeout});
 const initial=await sameState(), started=performance.now();
 const runs=[];
 for(let i=0;i<cycles||performance.now()-started<minutes*60000;i++){
  const t=performance.now();
  await page.getByRole('button',{name:'Descend',exact:true}).click({timeout:90000});
  await reached('Return to orbit');
  const ground=await snapshot('landing');
  assert.ok(ground.pixels.some((v,j)=>Math.abs(v-initial.pixels[j])>=12),'landing pixels must differ from orbit');
  const height=await page.evaluate(()=>window.planetProbe.eyeClearance());
  assert.ok(Math.abs(height-2)<.001,JSON.stringify(height));
  assert.ok(await page.evaluate(()=>planetProbe.nav().grounded));
  await page.keyboard.down('w');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='lost'||window.planetProbe.lastSwap()?.moving,null,{timeout:35000});
  await page.keyboard.up('w');
  const moved=await page.evaluate(()=>window.planetProbe.lastSwap());
  assert.ok(moved?.moving&&moved.walking&&moved.oldX>=32);
  await page.setViewportSize({width:720,height:450});
  await settings('high','1');
  const storm=await snapshot('resized storm');
  assert.deepEqual(storm.buffer,[720,450]);assert.ok(storm.bytes.texture>initial.bytes.texture);
  await page.setViewportSize({width:640,height:400});
  await settings('low','0');
  await page.getByRole('button',{name:'Return to orbit',exact:true}).click({timeout:90000});
  await reached('Descend');
  const returned=await snapshot('return');
  assert.ok(returned.pixels.some((v,j)=>Math.abs(v-ground.pixels[j])>=12),'orbit pixels must differ from ground');
  assert.ok(await page.evaluate(()=>window.planetProbe.nav().alt>=49999999));
  await reseed(i%2?'Terra':'Atlas');
  await snapshot('other seed');
  const settled=await sameState();
  assert.deepEqual(settled.live,initial.live);assert.deepEqual(settled.bytes,initial.bytes);
  assert.deepEqual(settled.buffer,initial.buffer);
  assert.equal(settled.terrain.bytes,0);
  assert.ok(!settled.terrain.pending&&!settled.terrain.workerBusy);
  assert.ok(settled.peak.buffer<64*1024**2&&settled.peak.texture<64*1024**2);
  // Two sets of 21 rings, each with a vertex buffer, index buffer and VAO.
  assert.ok(settled.peakLive.Buffer<=initial.live.Buffer+84);
  assert.ok(settled.peakLive.VertexArray<=initial.live.VertexArray+42);
  assert.ok(settled.framebufferChecks>initial.framebufferChecks);
  const completed={cycle:i+1,elapsedSeconds:Number(((performance.now()-t)/1000).toFixed(2)),height,storm:storm.bytes,
   walkMetres:moved.oldX,settled:{live:settled.live,bytes:settled.bytes,peak:settled.peak,peakLive:settled.peakLive,
    terrain:settled.terrain,terrainPeaks:settled.terrainPeaks,heap:settled.heap,framebufferChecks:settled.framebufferChecks}};
  runs.push(completed);console.log(JSON.stringify(completed));
 }
 const env=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2'),ext=g.getExtension('WEBGL_debug_renderer_info');
  return {renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),browser:navigator.userAgent};
 });
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({cycles:runs.length,minutes,elapsedSeconds:Number(((performance.now()-started)/1000).toFixed(2)),env,initial,runs,errors}));
} finally { await browser.close(); }
