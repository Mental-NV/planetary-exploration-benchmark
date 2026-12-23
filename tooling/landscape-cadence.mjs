// Match the cold and tropical waypoints in landscape-route.mjs. Screen
// the views separately, then time normal movement without pixel reads.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {flightCadence} from './flight-cadence.mjs';
import {analyzePresentationTrace} from './presentation-feedback.mjs';
import {chromium} from 'playwright-core';
import {dot,fromGeo,seedFromText} from '../src/world.js';
import {landingFrame,localDirection} from '../src/landing.js';
import {basinForSeed,riverCenter,riverHalfWidth,watershedDirection} from '../src/inland-water.js';

function waypoints(){
 const b=basinForSeed(seedFromText('Voyager'));
 const center=y=>watershedDirection(b,riverCenter(b,y),y);
 const west=(y,inland)=>watershedDirection(b,riverCenter(b,y)-riverHalfWidth(b,y)-inland,y);
 const shore=landingFrame(fromGeo(3.972892*Math.PI/180,-4.1244085*Math.PI/180));
 const at=s=>localDirection(shore,-.810064*s,.586341*s);
 function facing(seed,site,target,altitude,pitch){
  const {east,north}=landingFrame(site);
  return {seed,site,altitude,pitch,yaw:Math.atan2(dot(target,east),dot(target,north)),light:'noon'};
 }
 const coast=west(-61450,48),sea=center(b.mouth-1000);
 return {
  trees:facing('Voyager',west(-29100,310),center(-35500),100,.28),
  canopy:facing('Night',at(1660),at(3560),100,.39),
  breakers:facing('Voyager',coast,sea,100,.21),
  bank:facing('Voyager',coast,sea,2,.16),
  shore:facing('Night',at(10),at(-1500),100,.44),
  beach:facing('Night',at(10),at(-1500),2,.15),
 };
}

const sites=waypoints(),dir=process.env.PLANET_EVIDENCE??'evidence/landscape-cadence';
const executablePath=process.env.PLANET_CHROMIUM;
assert.ok(executablePath,'Set PLANET_CHROMIUM to a desktop Chrome executable');
const screen=process.env.PLANET_SCREEN==='1';
const uploads=process.env.PLANET_UPLOADS==='1';
assert.ok(!screen||!uploads,'Run static and moving diagnostics separately');
const port=Number(process.env.PLANET_PORT??4173);
const browser=await chromium.launch({executablePath,headless:screen||uploads});
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 async function load(port){
  await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
  await page.keyboard.press('h');
 }
 async function start(name,quality,weather){
  const initial=await page.evaluate(({pose,quality,weather})=>{
   const el=id=>document.getElementById(id);
   el('quality').value=quality;
   el('weather').value=weather;
   el('waves').value='3';
   if(el('seed').value!==pose.seed){
    el('seed').value=pose.seed;
    el('regenerate').click();
   }
   const p=planetProbe,meta=p.galleryPose(pose);
   const gl=el('sky').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {meta,stats:p.stats(),view:p.view(),env:p.environment(),seed:el('seed').value,
    weather:el('weather').value,waves:el('waves').value,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
    renderer:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)};
  },{pose:sites[name],quality,weather});
  assert.deepEqual(initial.stats.resolution,[1920,1080]);
  assert.equal(initial.stats.quality,quality);
  assert.equal(initial.seed,sites[name].seed);
  assert.equal(initial.weather,weather);
  assert.equal(initial.waves,'3');
  return initial;
 }
 if(screen){
  await load(port);
  const rows=[];
  for(const name of Object.keys(sites))for(const weather of ['0','1']){
   const initial=await start(name,'high',weather);
   const result=await page.evaluate(async()=>{
    const gl=document.querySelector('canvas').getContext('webgl2'),p=planetProbe;
    const pixel=new Uint8Array(4),ms=[];
    const casters=p.shadows(true);
    const draw=gl.drawArraysInstanced;
    let swell=0;
    gl.drawArraysInstanced=function(mode,start,count,instances){
     if(mode===gl.TRIANGLE_STRIP)swell+=(count-2)*instances;
     return draw.call(this,mode,start,count,instances);
    };
    p.redraw();
    delete gl.drawArraysInstanced;
    for(let i=-3;i<12;i++){
     const t=performance.now();
     p.redraw();
     gl.readPixels(960,540,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     if(i>=0)ms.push(performance.now()-t);
    }
    const rgba=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgba)));
    return {hash,casters,swell,ms,median:ms.toSorted((a,b)=>a-b)[6],error:gl.getError()};
   });
   assert.equal(result.error,0);
   rows.push({name,weather,initial,...result});
   console.log(name,weather,initial.stats.props.instances,result.casters,result.swell,result.median.toFixed(2));
   if(weather==='0')await page.screenshot({path:dir+'/'+name+'.png'});
  }
  await writeFile(dir+'/screen.json',JSON.stringify({browser:browser.version(),sites,rows,errors}));
  if(process.env.PLANET_COMPARE){
   const prior=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
   const images=r=>r.map(({name,weather,initial,hash})=>[name,weather,initial.view,initial.env,hash]);
   assert.equal(prior.browser,browser.version());
   assert.deepEqual(images(rows),images(prior.rows));
  }
 }else if(uploads){
  // This replay includes JS wrappers around the GL upload calls. Never
  // install them for the separate foreground cadence measurement.
  const rows=[];
  for(const name of ['canopy','breakers'])for(const weather of ['0','1']){
   await load(port);
   const initial=await start(name,process.env.PLANET_QUALITY??'high',weather);
   await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2');
    const buffer=gl.bufferData,idle=window.requestIdleCallback;
    const log=window.loadTrace={uploads:[],slices:[],pending:0,peak:0,frames:[]};
    gl.bufferData=function(target,data,usage){
     const t=performance.now();
     buffer.call(this,target,data,usage);
     log.uploads.push({t,ms:performance.now()-t,bytes:data.byteLength??data,stream:usage===gl.STREAM_DRAW});
    };
    window.requestIdleCallback=(fn,options)=>{
     log.peak=Math.max(log.peak,++log.pending);
     return idle.call(window,deadline=>{
      log.pending--;
      const t=performance.now();
      fn(deadline);
      log.slices.push({t,ms:performance.now()-t});
     },options);
    };
   });
   await page.keyboard.press('p');
   await page.keyboard.down('w');
   const run=await page.evaluate(()=>new Promise(resolve=>{
    const log=window.loadTrace,begin=performance.now();
    const observe=()=>{
     const {x,y}=planetProbe.nav();
     const {terrain,ground,props,propShadows}=planetProbe.stats();
     const distance=Math.hypot(x,y);
     log.frames.push({distance,terrain,ground,props,propShadows});
     if(distance>=112||performance.now()-begin>12000)resolve(log);
     else requestAnimationFrame(observe);
    };
    requestAnimationFrame(observe);
   }));
   await page.keyboard.up('w');
   await page.keyboard.press('p');
   const error=await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError());
   rows.push({name,weather,initial,run,error});
   await writeFile(dir+'/uploads.json',JSON.stringify({browser:browser.version(),rows,errors}));
   assert.equal(error,0);
   assert.ok(run.frames.at(-1).distance>=112&&run.uploads.length);
   assert.ok(run.frames.every(f=>!f.terrain.workerBusy&&!f.terrain.pending));
   assert.ok(run.peak<=4,'More queued idle callbacks than placement bands');
   console.log(name,weather,run.frames.length,run.uploads.length,run.slices.length,run.peak);
  }
 }else{
  const baseline=Number(process.env.PLANET_BASE_PORT??4175);
  const qualities=(process.env.PLANET_QUALITY??'low').split(',');
  const revisions=[process.env.PLANET_BASE_REVISION,process.env.PLANET_REVISION];
  assert.ok(revisions.every(Boolean),'Set PLANET_BASE_REVISION and PLANET_REVISION');
  const cdp=await browser.newBrowserCDPSession();
  const results=[];
  for(const quality of qualities)for(const weather of ['0','1'])for(let trial=1;trial<=3;trial++){
   const reference={};
   for(const build of trial%2?[0,1]:[1,0]){
    await load(build?port:baseline);
    await page.bringToFront();
    for(const name of ['canopy','breakers']){
     const id=[quality,weather,trial,build,name].join('-');
     const initial=await start(name,quality,weather);
     const match=[initial.stats.worldVersion,initial.view,initial.env,initial.renderer];
     if(reference[name])assert.deepEqual(match,reference[name]);
     reference[name]=match;
     assert.ok(!/swiftshader|llvmpipe/i.test(initial.renderer));
     // Keep the eye still and run the live renderer before measuring.
     await page.keyboard.press('p');
     await page.evaluate(()=>new Promise(resolve=>{
      let n=0;
      const warm=()=>++n===100?resolve():requestAnimationFrame(warm);
      requestAnimationFrame(warm);
     }));
     await cdp.send('Tracing.start',{transferMode:'ReturnAsStream',streamCompression:'gzip',
      traceConfig:{recordMode:'recordUntilFull',includedCategories:['blink.user_timing',
       'devtools.timeline','disabled-by-default-devtools.timeline.frame','cc','viz']}});
     await page.evaluate(name=>{
      const frames=[],begin=performance.now();
      window.approach=new Promise(resolve=>{
       const observe=ms=>{
        const {x,y,alt}=planetProbe.nav();
        const distance=Math.hypot(x,y);
        if(distance>0){
         if(!frames.length)performance.mark('aster:'+name+':start');
         frames.push({ms,alt,distance,foreground:document.hasFocus()&&!document.hidden});
        }
        if(distance>=112||ms-begin>12000){
         performance.mark('aster:'+name+':end');
         resolve({frames,view:planetProbe.view(),stats:planetProbe.stats(),env:planetProbe.environment()});
        }else requestAnimationFrame(observe);
       };
       requestAnimationFrame(observe);
      });
     },name);
     await page.keyboard.down('w');
     const run=await page.evaluate(()=>window.approach);
     await page.keyboard.up('w');
     const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
     await cdp.send('Tracing.end');
     await page.keyboard.press('p');
     const {stream,dataLossOccurred}=await done;
     assert.ok(stream&&!dataLossOccurred,'Missing or incomplete Chrome trace');
     const chunks=[];
     try{
      while(true){
       const {data,base64Encoded,eof}=await cdp.send('IO.read',{handle:stream,size:1_048_576});
       chunks.push(Buffer.from(data,base64Encoded?'base64':'utf8'));
       if(eof)break;
      }
     }finally{await cdp.send('IO.close',{handle:stream})}
     const trace=Buffer.concat(chunks);
     await writeFile(dir+'/'+id+'.json.gz',trace);
     const feedback=analyzePresentationTrace(JSON.parse(gunzipSync(trace)),true,[name])[name];
     const cadence=flightCadence(run.frames.map(f=>({...f,phase:name})),name);
     const row={quality,weather,trial,build,name,revision:revisions[build],cadence,feedback};
     const glError=await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getError());
     await writeFile(dir+'/'+id+'.json',JSON.stringify({browser:browser.version(),...row,
      pose:sites[name],initial,run,glError,errors}));
     assert.deepEqual(run.stats.resolution,[1920,1080]);
     assert.ok(run.frames.length>1&&run.frames.at(-1).distance>=112,'Incomplete flight');
     assert.ok(run.frames.every(f=>f.foreground&&f.alt===100),'Background sample or altitude change');
     assert.equal(glError,0);
     assert.deepEqual(errors,[]);
     console.log(id,cadence.frames,cadence.p95Ms,cadence.maxMs,feedback.distinctFeedbackTimestamps);
     results.push(row);
     await writeFile(dir+'/results.json',JSON.stringify(results));
    }
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
