const chromium=process.env.PLANET_CHROMIUM?null:(await import('@sparticuz/chromium')).default;
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {observeGL} from './gl-observer.mjs';
import {blendCoverage} from './blend-coverage.mjs';
import {flightCadence} from './flight-cadence.mjs';
import {RADIUS,unit,dot,cross} from '../src/world.js';
import {mkdir,open,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-continuous';
const traceMode=process.env.PLANET_TRACE==='1';
const warmup=process.env.PLANET_WARMUP===undefined?traceMode:process.env.PLANET_WARMUP==='1';
const fixed1080=process.env.PLANET_FIXED_1080==='1';
const walk=process.env.PLANET_FLIGHT_WALK==='1';
const night=process.env.PLANET_NIGHT==='1';
assert.ok(!night||walk,'The night check needs the ground walk and camera samples');
const launchDelay=Number(process.env.PLANET_LAUNCH_DELAY??0);
const launchFallback=process.env.PLANET_LAUNCH_FALLBACK==='1';
const requireUnimpeded=process.env.PLANET_REQUIRE_UNIMPEDED==='1'||launchDelay===0;
assert.ok(Number.isInteger(launchDelay)&&launchDelay>=0&&launchDelay<=18000);
assert.ok(!(launchFallback||launchDelay)||traceMode,'Fault cases require a launch trace');
const reentry=process.env.PLANET_VERIFY_REENTRY==='1';
assert.ok(!reentry||walk,'reentry check requires the composite walk mode');
// This composite route is a functional check, not an uncontaminated timing run.
assert.ok(!walk||(!traceMode&&process.env.PLANET_WARMUP!=='1'),
 'The composite walk uses allocation tracking and no reset; use a separate native timing run');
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
 if(walk)await page.addInitScript(observeGL);
 if(launchFallback)await page.addInitScript(()=>{
  window.Worker=class {constructor(){throw Error('QA: worker constructor unavailable');}};
 });
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa'+(fixed1080?'&fixed1080=1':'')+(walk?'&traceWalk=1':'')+(traceMode?'&traceLaunch=1':'')+(launchDelay?'&launchDelay='+launchDelay:''));
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 await page.locator('#quality').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));},quality);
 if(warmup){
  await page.evaluate(()=>window.planetProbe.sample(2));
  await page.keyboard.press('r');
 }
 if(weather!==undefined){
  await page.locator('#weather').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));},weather);
 }
 if(night)await page.evaluate(()=>{
  // Local midnight at the Aster automatic landing, to the nearest slider tick.
  const solar=document.querySelector('#solar'),adapt=document.querySelector('#adapt');
  solar.value='2.3';solar.dispatchEvent(new Event('input',{bubbles:true}));
  adapt.checked=true;adapt.dispatchEvent(new Event('change',{bubbles:true}));
 });
 if(traceMode)await page.bringToFront();
 const config=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2');
  const ext=g.getExtension('WEBGL_debug_renderer_info');
  return {...window.planetProbe.stats(),framebuffer:[g.drawingBufferWidth,g.drawingBufferHeight],viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
    renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),
    browser:navigator.userAgent,visibility:document.visibilityState,screen:[screen.width,screen.height],
    focused:document.hasFocus(),seed:document.querySelector('#seed').value,weather:document.querySelector('#weather').value};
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
 const beginEvidence=()=>page.evaluate(({statsOnly,traceMode,walk,night})=>{
  const canvas=document.querySelector('canvas'), samples=[];
  let moving=true,recorder=null,ready=null,recordingStartedMs=null,phaseWas='idle';
  const marks=new Set();
  function mark(name){if(!marks.has(name)){performance.mark('aster:'+name);marks.add(name);}}
  function collect(now){
   if(!moving)return;
   const nav=window.planetProbe.nav();
   const snapshot=walk?{view:planetProbe.view(),clearance:planetProbe.eyeClearance(),grounded:nav.grounded}:null;
   if(night)snapshot.environment=planetProbe.environment();
   samples.push({ms:now,observed:performance.now(),alt:nav.alt,phase:nav.phase,...snapshot,
    foreground:traceMode?document.hasFocus()&&!document.hidden:undefined});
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
  if(traceMode)document.querySelector('#flight').addEventListener('click',()=>mark('launch:click'),{capture:true,once:true});
  if(!statsOnly){
   const parts=[];
   recorder=new MediaRecorder(canvas.captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1800000});
   recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
   ready=new Promise(resolve=>{
    recorder.addEventListener('stop',()=>{
     const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(parts,{type:recorder.mimeType}));
    },{once:true});
   });
   recordingStartedMs=performance.now();
   recorder.start(1000);
  }
  window.flightEvidence=async()=>{moving=false;recorder?.stop();return {samples,recordingStartedMs,video:ready?await ready:null,marks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('aster:')).map(x=>({name:x.name,ms:x.startTime}))};};
 },{statsOnly,traceMode,walk,night});
 await beginEvidence();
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
 const resourceBefore=walk?await page.evaluate(()=>window.resourceSnapshot()):null;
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
 if(walk)console.error('Landed at 2 m');
 const groundWalk=walk?await walkingSegment():null;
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
 const resourceAfter=walk?await page.evaluate(()=>window.resourceSnapshot()):null;
 if(walk)checkOrbitResources(resourceAfter);
 function checkOrbitResources(snapshot){
  assert.equal(snapshot.incomplete,0);
  assert.equal(snapshot.losses,0);
  assert.deepEqual(snapshot.live,resourceBefore.live,'return did not settle to the initial handle counts');
  assert.deepEqual(snapshot.bytes,resourceBefore.bytes,'tracked bytes grew after the return');
 }
 async function walkingSegment(){
  const swaps=[];
  const origin=unit(await page.evaluate(()=>{
   planetProbe.streamTrace(true);
   return planetProbe.view().eye;
  }));
  await page.locator('#sky').click({position:{x:80,y:80}});
  // No staged position, reset, seed change, mouse-wheel speed change or Shift.
  await page.keyboard.down('a');
  try{
   for(let i=0;i<3;i++){
    const count=i+1;
    await page.waitForFunction(n=>window.planetProbe.streamTrace().swaps.filter(s=>s.walking).length>=n,
     count,{timeout:60000});
    const snap=await page.evaluate(()=>({swap:window.planetProbe.lastSwap(),clearance:window.planetProbe.eyeClearance()}));
    assert.ok(snap.swap.walking&&snap.swap.moving);
    assert.ok(Math.abs(snap.clearance-2)<.001,JSON.stringify(snap));
    const {eye:before}=snap.swap.priorView,{eye:after}=snap.swap.nextView;
    const eyeDelta=Math.hypot(...before.map((v,j)=>v-after[j]))*RADIUS;
    assert.ok(eyeDelta<=.12001,JSON.stringify({eyeDelta,snap}));
    for(const basis of ['forward','right','up'])
     assert.ok(Math.hypot(...snap.swap.priorView[basis].map((v,j)=>v-snap.swap.nextView[basis][j]))<1e-6);
    console.error('Walking swap '+count+' at 2 m');
    swaps.push({eyeDelta,clearance:snap.clearance,stagedProps:snap.swap.stagedProps});
   }
   await page.waitForFunction(({origin,radius})=>{
    const eye=planetProbe.view().eye,len=Math.hypot(...eye);
    return radius*Math.hypot(...eye.map((v,i)=>v/len-origin[i]))>=120;
   },{origin,radius:RADIUS},{timeout:30000});
  }finally{await page.keyboard.up('a');}
  const trace=await page.evaluate(()=>window.planetProbe.streamTrace('stop'));
  assert.equal(trace.droppedSamples,0);
  assert.ok(trace.frames.length>10&&trace.frames.every(f=>Math.abs(f.clearance-2)<.001));
  const speeds=trace.frames.map(f=>f.tangentSpeedMps).filter(v=>v>.04).sort((a,b)=>a-b);
  const medianMps=speeds[Math.floor(speeds.length/2)]??0;
  const end=unit(await page.evaluate(()=>planetProbe.view().eye));
  const metres=RADIUS*Math.atan2(Math.hypot(...cross(origin,end)),dot(origin,end));
  assert.ok(metres>=120&&Math.abs(medianMps-4.7)<.01,JSON.stringify({metres,medianMps}));
  await page.keyboard.down('Space');
  try{await page.waitForFunction(()=>planetProbe.nav().alt>=15);}
  finally{await page.keyboard.up('Space');}
  const lifted=await page.evaluate(()=>({nav:planetProbe.nav(),clearance:planetProbe.eyeClearance()}));
  assert.ok(!lifted.nav.grounded&&lifted.clearance>14);
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>planetProbe.nav().grounded);
  const touchdown=await page.evaluate(()=>({nav:planetProbe.nav(),clearance:planetProbe.eyeClearance()}));
  assert.ok(Math.abs(touchdown.clearance-2)<.01);
  console.error('Walked',metres.toFixed(2),'m, lifted to',lifted.clearance.toFixed(2),'m and landed');
  return {metres,medianMps,lifted,touchdown,swaps,samples:trace.frames.length,
   refusals:trace.refusals.length,droppedSamples:trace.droppedSamples};
 }
 function checkRoute(frames){
  for(const phase of ['descent','ascent']){
   const motion=frames.filter(f=>f.phase===phase);
   for(const altitude of [50000000,10000000,400000,50000,10000,1000,100,2]){
    assert.ok(motion.some(f=>Math.abs(f.alt-altitude)<=.1*altitude),phase+' missed '+altitude+' m');
   }
  }
  for(const f of frames)if(f.clearance!==null){
   assert.ok(f.clearance>=1.99&&(!f.grounded||Math.abs(f.clearance-2)<.01),JSON.stringify(f));
  }
  if(night){
   const target=2.1+.22*Number(config.weather);
   let step=0;
   for(const [i,f] of frames.entries()){
    const {exposure,sun,solarHours}=f.environment;
    assert.equal(solarHours,2.3);
    assert.ok(dot(unit(f.view.eye),sun)<-.18,'Eye crossed into twilight');
    assert.ok(exposure>=1&&exposure<=target+1e-6);
    if(i)step=Math.max(step,Math.abs(exposure-frames[i-1].environment.exposure));
   }
   const ground=frames.filter(f=>f.grounded&&f.clearance!==null);
   assert.ok(ground.length>0&&Math.abs(ground.at(-1).environment.exposure-target)<.01);
   assert.ok(frames.at(-1).environment.exposure<1.01);
   console.log('Night exposure',target,'maximum step',step);
  }
 }
 const {samples,video,marks,recordingStartedMs}=await page.evaluate(()=>window.flightEvidence());
 // Preserve expensive evidence even if a later acceptance gate fails.
 const raw={revision,config,ground,groundWalk,orbit,errors,marks,samples,recordingStartedMs,
  mode:{traceMode,warmup,fixed1080,walk,night,reentry,statsOnly,launchDelay,launchFallback,requireUnimpeded}};
 await writeFile(dir+'/flight-raw.json',JSON.stringify(raw,null,2));
 if(video)await writeFile(dir+'/continuous-flight.webm',Buffer.from(video,'base64'));
 if(walk)checkRoute(samples);
 let verifiedReentry=false;
 if(reentry){
  await beginEvidence();
  await page.getByRole('button',{name:'Descend',exact:true}).click({timeout:90000});
  await reached('Return to orbit');
  assert.ok((await rendered('reentry')).some((v,i)=>Math.abs(v-returnPixels[i])>=12));
  const again=await page.evaluate(()=>({nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance()}));
  assert.ok(again.nav.grounded&&Math.abs(again.clearance-2)<.001,JSON.stringify(again));
  const repeatWalk=await walkingSegment();
  await page.getByRole('button',{name:'Return to orbit',exact:true}).click({timeout:90000});
  await reached('Descend');
  await rendered('second orbit');
  const secondOrbit=await page.evaluate(()=>planetProbe.nav());
  const {video:repeatVideo,...repeat}=await page.evaluate(()=>window.flightEvidence());
  await writeFile(dir+'/flight-repeat.json',JSON.stringify({revision,config,ground:again,groundWalk:repeatWalk,
   orbit:secondOrbit,errors,...repeat},null,2));
  if(repeatVideo)await writeFile(dir+'/continuous-repeat.webm',Buffer.from(repeatVideo,'base64'));
  checkRoute(repeat.samples);
  assert.ok(secondOrbit.alt>=49_999_999);
  checkOrbitResources(await page.evaluate(()=>window.resourceSnapshot()));
  verifiedReentry=true;
 }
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
  assert.equal(marks.filter(x=>!x.name.startsWith('aster:launch:')).length,8,'trace needs the four blend boundaries and both flight phases');
  assert.equal(await page.evaluate(()=>window.contextLosses),0);
 }

 const summarize=(...args)=>flightCadence(samples,...args);
 let launchTiming=null;
 if(traceMode){
  const names=['click','setup-start','setup-end','first-motion-submitted'];
  const [click,start,end,draw]=names.map(name=>{
   const hits=marks.filter(x=>x.name==='aster:launch:'+name);
   assert.equal(hits.length,1,'Expected one launch marker: '+name);
   return hits[0].ms;
  });
  assert.ok(click<=start&&start<=end&&end<=draw,'Launch markers out of order');
  const ready=marks.find(x=>x.name==='aster:launch:site-ready')?.ms;
  const hold=marks.find(x=>x.name==='aster:launch:guard-hold')?.ms;
  const blend=marks.find(x=>x.name==='aster:descent:enter-terrain-blend')?.ms;
  assert.ok(draw<=ready&&ready<=blend,'Expected terrain to be ready after first motion, before the blend');
  if(launchDelay>=16000){
   assert.ok(draw<=hold&&hold<=ready,'Expected a safe hold before the forced delayed build');
   const waiting=samples.filter(s=>s.phase==='descent'&&s.observed>=hold&&s.observed<ready);
   assert.ok(waiting.length>1&&waiting.every(s=>s.alt>=17_999),'Expected multiple samples at or above the pre-blend guard: '+JSON.stringify(waiting.slice(-3)));
   // A callback timestamp deferred by a blocked main thread must not
   // let the first resumed frame jump over the terrain blend.
   assert.ok(blend-ready>=100,'Descent skipped the flight path just below the guard');
  }
  if(requireUnimpeded)assert.equal(hold,undefined,'Expected unimpeded descent on this run');
  launchTiming={warmup,launchDelay,launchFallback,siteReadyMs:ready-click,readyBeforeBlendMs:blend-ready,guardHeld:hold!==undefined,clickToSetupMs:start-click,setupMs:end-start,setupEndToMotionSubmissionMs:draw-end,clickToMotionSubmissionMs:draw-click};
 }
 const result={revision,launchTiming,resolutionMode:fixed1080?'fixed-1920x1080':'preset-scaling',mode:traceMode?'chrome-trace-without-readback-or-recording':statsOnly?'rAF-cadence-without-recording':'functional-evidence-with-recording',config,errors,ground,orbit,verifiedPixels:orbitPixels?orbitPixels.length/3:0,marks,
  motion:summarize(),backgroundSamples:traceMode?samples.filter(s=>s.phase!=='idle'&&!s.foreground).length:null,
  descent:summarize('descent'),descentBlend:summarize('descent',4200,16000),
  ascent:summarize('ascent'),ascentBlend:summarize('ascent',4200,16000),
  blendCoverage:{descent:blendCoverage(samples,'descent'),ascent:blendCoverage(samples,'ascent')},
  daylightBand:{descent:summarize('descent',19000,85000),ascent:summarize('ascent',19000,85000)},
  groundWalk,resourceBefore,resourceAfter,verifiedReentry,
  // rAF callback cadence is not browser presentation or GPU timing.
  metric:'requestAnimationFrame callback cadence'};
 if(walk)for(const phase of ['descent','ascent']){
  assert.ok(result.daylightBand[phase].frames>=1,'No sample inside the daylight band on '+phase);
  assert.ok(samples.some(s=>s.phase===phase&&s.alt>=4200&&s.alt<=16000),'No sample inside the terrain blend on '+phase);
 }
 assert.deepEqual(errors,[]);
 assert.ok(result.descent.frames>15&&result.ascent.frames>15);
 await writeFile(dir+'/flight-timing.json',JSON.stringify({...result,samples,recordingStartedMs},null,2));
 console.log(JSON.stringify(result));
} finally { await browser.close(); }
