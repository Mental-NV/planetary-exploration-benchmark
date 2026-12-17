import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {blendCoverage} from './blend-coverage.mjs';

// Offline visualization of the actual button-driven flight controller.
// The virtual simulation clock is intentionally decoupled from wall time.
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-clocked-handoff';
const viewport={width:Number(process.env.PLANET_VIEWPORT_WIDTH??480),height:Number(process.env.PLANET_VIEWPORT_HEIGHT??300)};
const weather=process.env.PLANET_WEATHER??'0',quality=process.env.PLANET_QUALITY??'low';
const step=Number(process.env.PLANET_CLOCK_STEP??64);
assert.ok(Number.isInteger(step)&&step>=16&&step<=80,'sample step must be 16–80 simulated ms');
const chunks=[
 {phase:'descent',button:'Descend',lo:12500,hi:15400,rest:28500,final:'Return to orbit'},
 {phase:'ascent',button:'Return to orbit',lo:9800,hi:12450,rest:24500,final:'Descend'},
];
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport,deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.addInitScript(()=>{window.contextLosses=0;document.addEventListener('webglcontextlost',()=>window.contextLosses++,true);});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto('http://127.0.0.1:4173/?qa&traceLaunch=1');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 const time=await page.evaluate(()=>Date.now());
 await page.clock.pauseAt(new Date(time+1000));
 const config=await page.evaluate(({weather,quality})=>{
  // Playwright's mocked Performance Timeline does not retain entries.
  // Observe the app's existing marker without changing runtime code.
  const mark=performance.mark.bind(performance);
  window.handoffLaunchReady=false;
  performance.mark=(name,...args)=>{
   if(name==='aster:launch:site-ready')window.handoffLaunchReady=true;
   return mark(name,...args);
  };
  document.querySelector('#weather').value=weather;
  document.querySelector('#quality').value=quality;
  const g=document.querySelector('canvas').getContext('webgl2');
  const ext=g.getExtension('WEBGL_debug_renderer_info');
  return {weather,quality,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
   seed:document.querySelector('#seed').value,browser:navigator.userAgent,renderer:g.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:g.RENDERER)};
 },{weather,quality});
 const results={revision:process.env.PLANET_REVISION??'working-tree',kind:'virtual-clock flight diagnostic; not live footage or FPS',step,config};
 for(const {phase,button,lo,hi,rest,final} of chunks){
  const folder=dir+'/'+phase; await mkdir(folder,{recursive:true});
  const t0=await page.evaluate(expected=>{
   const button=document.querySelector('#flight');
   if(button.textContent!==expected)throw Error('Unexpected flight button: '+button.textContent);
   const start=performance.now();button.click();return start;
  },button);
  if(phase==='descent'){
   // Let worker, idle callbacks and normal rendering progress before
   // jumping the simulation clock into the blend review.
   await page.clock.resume();
   await page.waitForFunction(()=>window.handoffLaunchReady===true,
    null,{polling:100,timeout:10000});
   await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+750)));
  }
  const elapsed=await page.evaluate(start=>performance.now()-start,t0);
  assert.ok(elapsed<lo,'Terrain preparation overtook the blend capture window');
  await page.clock.fastForward(lo-elapsed);
  const frames=[], hashes=new Set();
  for(let offset=lo;offset<=hi;offset+=step){
   if(offset>lo)await page.clock.runFor(step);
   const {png,...frame}=await page.evaluate(t0=>{
    const p=window.planetProbe,c=document.querySelector('canvas'),g=c.getContext('webgl2');
    if(window.contextLosses||!g||g.isContextLost())throw Error('Graphics context lost');
    if(document.documentElement.dataset.rendered!=='true')throw Error('Renderer not ready');
    const {alt,phase}=p.nav();
    p.redraw();
    const png=c.toDataURL('image/png').split(',')[1];
    if(g.getError()!==0)throw Error('Invalid WebGL draw');
    return {alt,phase,ms:performance.now()-t0,resolution:[c.width,c.height],png};
   },t0);
   assert.equal(frame.phase,phase);
   const last=frames.at(-1);
   if(last)assert.ok(frame.ms>last.ms&&(phase==='descent'?frame.alt<last.alt:frame.alt>last.alt),JSON.stringify({last,frame}));
   const index=String(frames.length).padStart(3,'0'),pixels=Buffer.from(png,'base64');
   assert.ok(pixels.length>500,'frame missing');
   hashes.add(createHash('sha256').update(pixels).digest('hex'));
   await writeFile(folder+'/frame-'+index+'.png',pixels);
   frames.push(frame);
  }
  const cover=blendCoverage(frames,phase);
  assert.ok(cover.inBandCallbacks>=10&&cover.bracketed&&cover.longestOverlappingGap.ms<=100,JSON.stringify(cover));
  assert.ok(hashes.size>=frames.length*.9,'flight sequence contains duplicate frames');
  await page.clock.fastForward(rest-(lo+Math.floor((hi-lo)/step)*step));
  const endpoint=await page.evaluate(()=>({nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance(),button:document.querySelector('#flight').textContent,losses:window.contextLosses}));
  assert.equal(endpoint.losses,0);
  assert.equal(endpoint.button,final);
  if(phase==='descent')assert.ok(endpoint.nav.grounded&&Math.abs(endpoint.clearance-2)<.001,JSON.stringify(endpoint));
  else assert.ok(endpoint.nav.alt>=49_999_999,JSON.stringify(endpoint));
  results[phase]={coverage:cover,frames,uniqueFrames:hashes.size,endpoint};
  await writeFile(dir+'/clocked-handoff.json',JSON.stringify(results,null,2));
  console.log(phase, frames.length,JSON.stringify(cover));
 }
 assert.deepEqual(errors,[]);
} finally { await browser.close(); }
