import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {blendCoverage} from './blend-coverage.mjs';
import {mkdir,open,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-continuous';
const traceMode=process.env.PLANET_TRACE==='1';
const fixed1080=process.env.PLANET_FIXED_1080==='1';
const statsOnly=traceMode||process.env.PLANET_STATS_ONLY==='1';
await mkdir(dir,{recursive:true});
const nativeExecutable=process.env.PLANET_CHROMIUM;
const browser=await playwright.launch(nativeExecutable
 ? {executablePath:nativeExecutable,args:[],headless:process.env.PLANET_HEADLESS==='1'}
 : {executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const revision=process.env.PLANET_REVISION??'working-tree';
 const width=Number(process.env.PLANET_VIEWPORT_WIDTH??800);
 const height=Number(process.env.PLANET_VIEWPORT_HEIGHT??500);
 const quality=process.env.PLANET_QUALITY??'low';
 const weather=process.env.PLANET_WEATHER;
 assert.ok(['low','medium','high','ultra'].includes(quality),'Unknown graphics preset');
 assert.ok(weather===undefined||['0','.38','.72','1'].includes(weather),'Unknown weather option; use 0, .38, .72, or 1');
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:Number(process.env.PLANET_DPR??1)});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.addInitScript(()=>{
  window.contextLosses=0;
  document.addEventListener('webglcontextlost',()=>window.contextLosses++,true);
 });
 await page.goto('http://127.0.0.1:4173/?qa'+(fixed1080?'&fixed1080=1':''));
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 await page.locator('#quality').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));},quality);
 if(process.env.PLANET_WARMUP==='1'||traceMode){
  await page.evaluate(()=>window.planetProbe.sample(2));
  await page.keyboard.press('r');
 }
 if(weather!==undefined){
  await page.locator('#weather').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));},weather);
 }
 if(traceMode)await page.bringToFront();
 const config=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2');
  const ext=g.getExtension('WEBGL_debug_renderer_info');
  return {...window.planetProbe.stats(),framebuffer:[g.drawingBufferWidth,g.drawingBufferHeight],viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
    renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),
    browser:navigator.userAgent,visibility:document.visibilityState,seed:document.querySelector('#seed').value,weather:document.querySelector('#weather').value};
 });
 assert.equal(config.quality,quality);
 if(weather!==undefined)assert.equal(config.weather,weather);
 if(fixed1080)assert.deepEqual(config.framebuffer,[1920,1080]);
 if(traceMode)assert.equal(config.visibility,'visible','the trace tab must be in the foreground');
 const cdp=traceMode?await browser.newBrowserCDPSession():null;
 if(cdp)await cdp.send('Tracing.start',{
  transferMode:'ReturnAsStream',
  traceConfig:{recordMode:'recordUntilFull',includedCategories:[
   'blink.user_timing','devtools.timeline','disabled-by-default-devtools.timeline.frame','cc','viz'
  ]}
 });
 await page.evaluate(({statsOnly,traceMode})=>{
  const canvas=document.querySelector('canvas'), samples=[];
  let moving=true,recorder=null,ready=null,phaseWas='idle';
  const marks=new Set();
  function mark(name){if(!marks.has(name)){performance.mark('aster:'+name);marks.add(name);}}
  function collect(now){
   if(!moving)return;
   const nav=window.planetProbe.nav();
   samples.push({ms:now,alt:nav.alt,phase:nav.phase});
   if(traceMode){
    const {phase,alt}=nav;
    if(phase!==phaseWas){
     if(phaseWas!=='idle')mark(phaseWas+':end');
     if(phase!=='idle')mark(phase+':start');
     phaseWas=phase;
    }
    if(phase==='descent'){
     if(alt<=16000)mark('descent:enter-terrain-blend');
     if(alt<4200)mark('descent:exit-terrain-blend');
    }else if(phase==='ascent'){
     if(alt>=4200)mark('ascent:enter-terrain-blend');
     if(alt>16000)mark('ascent:exit-terrain-blend');
    }
   }
   requestAnimationFrame(collect);
  }
  requestAnimationFrame(collect);
  if(!statsOnly){
   const parts=[];
   recorder=new MediaRecorder(canvas.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1800000});
   recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
   ready=new Promise(resolve=>{
    recorder.addEventListener('stop',()=>{
     const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(parts,{type:recorder.mimeType}));
    },{once:true});
   });
   recorder.start(1000);
  }
  window.flightEvidence=async()=>{moving=false;recorder?.stop();return {samples,video:ready?await ready:null,marks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('aster:')).map(x=>({name:x.name,ms:x.startTime}))};};
 },{statsOnly,traceMode});
 const rendered=async(button)=>page.evaluate(name=>{
  const c=document.querySelector('canvas'),g=c.getContext('webgl2');
  if(window.contextLosses||!g||g.isContextLost())throw Error('WebGL context lost during '+name);
  if(document.documentElement.dataset.rendered!=='true')throw Error('Renderer did not finish '+name);
  window.planetProbe.redraw();
  const bytes=new Uint8Array(4),channels=[];
  for(const x of [.15,.37,.53,.74,.87])for(const y of [.12,.31,.52,.73,.88]){
   g.readPixels(Math.floor(x*c.width),Math.floor(y*c.height),1,1,g.RGBA,g.UNSIGNED_BYTE,bytes);
   channels.push(...bytes.slice(0,3));
  }
  if(Math.max(...channels)<8||Math.max(...channels)-Math.min(...channels)<7||g.getError()!==0)throw Error('Blank or invalid WebGL readback at '+name);
  return channels;
 },button);
 const reached=async(name)=>page.waitForFunction(text=>window.contextLosses||
  document.querySelector('#flight').textContent===text,name,{timeout:90000});
 const orbitPixels=traceMode?null:await rendered('start');
 await page.getByRole('button',{name:'Descend',exact:true}).click({timeout:90000});
 await reached('Return to orbit');
 const groundPixels=traceMode?null:await rendered('landing');
 if(!traceMode)assert.ok(groundPixels.some((v,i)=>Math.abs(v-orbitPixels[i])>=12),'landing pixels must differ from orbital pixels');
 const ground=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2');
  return {nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance(),framebuffer:[g.drawingBufferWidth,g.drawingBufferHeight]};
 });
 if(fixed1080)assert.deepEqual(ground.framebuffer,[1920,1080]);
 assert.ok(ground.nav.grounded&&Math.abs(ground.clearance-2)<.001,JSON.stringify(ground));
 await page.getByRole('button',{name:'Return to orbit',exact:true}).click({timeout:90000});
 await reached('Descend');
 const returnPixels=traceMode?null:await rendered('return to orbit');
 if(!traceMode)assert.ok(returnPixels.some((v,i)=>Math.abs(v-groundPixels[i])>=12),'return pixels must differ from landing pixels');
 const orbit=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2');
  return {...window.planetProbe.nav(),framebuffer:[g.drawingBufferWidth,g.drawingBufferHeight]};
 });
 if(fixed1080)assert.deepEqual(orbit.framebuffer,[1920,1080]);
 assert.ok(orbit.alt>=49_999_999,JSON.stringify(orbit));
 // Let the final ascent marker observe the settled phase before ending.
 if(traceMode)await page.waitForFunction(()=>performance.getEntriesByName('aster:ascent:end').length===1);
 const {samples,video,marks}=await page.evaluate(()=>window.flightEvidence());
 if(cdp){
  const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');
  const {stream,dataLossOccurred}=await done;
  assert.ok(stream,'Tracing did not return an output stream');
  const file=await open(dir+'/chrome-flight-trace.json','w');
  try{
   while(true){
    const {data,base64Encoded,eof}=await cdp.send('IO.read',{handle:stream,size:1_048_576});
    await file.write(Buffer.from(data,base64Encoded?'base64':'utf8'));
    if(eof)break;
   }
  }finally{await file.close();await cdp.send('IO.close',{handle:stream});}
  assert.equal(!!dataLossOccurred,false,'tracing buffer overflow');
  assert.equal(marks.length,8,'trace needs the four blend boundaries and both flight phases');
  assert.equal(await page.evaluate(()=>window.contextLosses),0);
 }

 function summarize(phase,lo=0,hi=Infinity){
  const frames=samples.filter(s=>s.phase===phase&&s.alt>=lo&&s.alt<=hi);
  const delta=frames.slice(1).map((f,i)=>f.ms-frames[i].ms).sort((a,b)=>a-b);
  const pct=p=>delta.length?delta[Math.ceil(p*delta.length)-1]:null;
  return {frames:frames.length,p50Ms:pct(.50),p95Ms:pct(.95),p99Ms:pct(.99),over33ms:delta.filter(x=>x>33.4).length};
 }
 const result={revision,resolutionMode:fixed1080?'fixed-1920x1080':'preset-scaling',mode:traceMode?'chrome-trace-without-readback-or-recording':statsOnly?'rAF-cadence-without-recording':'functional-evidence-with-recording',config,errors,ground,orbit,verifiedPixels:orbitPixels?orbitPixels.length/3:0,marks,
  descent:summarize('descent'),descentBlend:summarize('descent',4200,16000),
  ascent:summarize('ascent'),ascentBlend:summarize('ascent',4200,16000),
  blendCoverage:{descent:blendCoverage(samples,'descent'),ascent:blendCoverage(samples,'ascent')},
  // rAF callback cadence is not browser presentation or GPU timing.
  metric:'requestAnimationFrame callback cadence'};
 assert.deepEqual(errors,[]);
 assert.ok(result.descent.frames>15&&result.ascent.frames>15);
 await writeFile(dir+'/flight-timing.json',JSON.stringify({...result,samples},null,2));
 if(video)await writeFile(dir+'/continuous-flight.webm',Buffer.from(video,'base64'));
 console.log(JSON.stringify(result));
} finally { await browser.close(); }
