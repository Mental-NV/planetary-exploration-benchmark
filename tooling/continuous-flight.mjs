import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-continuous';
const statsOnly=process.env.PLANET_STATS_ONLY==='1';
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
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:Number(process.env.PLANET_DPR??1)});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 await page.locator('#quality').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));},quality);
 if(process.env.PLANET_WARMUP==='1'){
  await page.evaluate(()=>window.planetProbe.sample(2));
  await page.keyboard.press('r');
 }
 if(process.env.PLANET_WEATHER!==undefined){
  await page.locator('#weather').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));},process.env.PLANET_WEATHER);
 }
 const config=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2');
  const ext=g.getExtension('WEBGL_debug_renderer_info');
  return {...window.planetProbe.stats(),viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
    renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),
    browser:navigator.userAgent,seed:document.querySelector('#seed').value,weather:document.querySelector('#weather').value};
 });
 await page.evaluate(statsOnly=>{
  const canvas=document.querySelector('canvas'), samples=[];
  let moving=true,recorder=null,ready=null;
  function collect(now){
   if(!moving)return;
   const nav=window.planetProbe.nav();
   samples.push({ms:now,alt:nav.alt,phase:nav.phase});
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
  window.flightEvidence=async()=>{moving=false;recorder?.stop();return {samples,video:ready?await ready:null};};
 },statsOnly);
 await page.getByRole('button',{name:'Descend',exact:true}).click({timeout:90000});
 await page.getByRole('button',{name:'Return to orbit',exact:true}).waitFor({timeout:90000});
 const ground=await page.evaluate(()=>({nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance()}));
 assert.ok(ground.nav.grounded&&Math.abs(ground.clearance-2)<.001,JSON.stringify(ground));
 await page.getByRole('button',{name:'Return to orbit',exact:true}).click({timeout:90000});
 await page.getByRole('button',{name:'Descend',exact:true}).waitFor({timeout:90000});
 const orbit=await page.evaluate(()=>window.planetProbe.nav());
 assert.ok(orbit.alt>=49_999_999,JSON.stringify(orbit));
 const {samples,video}=await page.evaluate(()=>window.flightEvidence());
 function summarize(phase,lo=0,hi=Infinity){
  const frames=samples.filter(s=>s.phase===phase&&s.alt>=lo&&s.alt<=hi);
  const delta=frames.slice(1).map((f,i)=>f.ms-frames[i].ms).sort((a,b)=>a-b);
  const pct=p=>delta.length?delta[Math.ceil(p*delta.length)-1]:null;
  return {frames:frames.length,p50Ms:pct(.50),p95Ms:pct(.95),p99Ms:pct(.99),over33ms:delta.filter(x=>x>33.4).length};
 }
 const result={revision,mode:statsOnly?'rAF-cadence-without-recording':'functional-evidence-with-recording',config,errors,ground,orbit,
  descent:summarize('descent'),descentBlend:summarize('descent',4200,16000),
  ascent:summarize('ascent'),ascentBlend:summarize('ascent',4200,16000),
  // rAF callback cadence is not browser presentation or GPU timing.
  metric:'requestAnimationFrame callback cadence'};
 assert.deepEqual(errors,[]);
 assert.ok(result.descent.frames>15&&result.ascent.frames>15);
 await writeFile(dir+'/flight-timing.json',JSON.stringify({...result,samples},null,2));
 if(video)await writeFile(dir+'/continuous-flight.webm',Buffer.from(video,'base64'));
 console.log(JSON.stringify(result));
} finally { await browser.close(); }
