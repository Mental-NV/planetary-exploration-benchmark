// Real-time control and streaming evidence, separate from the shot gallery.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {recordCanvas} from './canvas-clip.mjs';
import {propBands} from '../src/surface-props.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/tour-stream';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 await page.keyboard.press('h');
 const finish=process.env.PLANET_CLIPS==='1'?await recordCanvas(page,dir+'/tour.webm'):null;
 await page.evaluate(({trace,bands})=>{
  const label=document.querySelector('#telemetry');
  const log=window.director={frames:0,shots:[],builds:[],gaps:[],maxGap:0};
  let start,previous,build;
  if(trace){
   log.idle=[];log.coverage={};
   const idle=window.requestIdleCallback.bind(window);
   window.requestIdleCallback=(work,options)=>idle(deadline=>{
    const before=planetProbe.propsAnchors(),remaining=deadline.timeRemaining();
    const t=performance.now();
    work(deadline);
    const dt=performance.now()-t,after=planetProbe.propsAnchors();
    const changed=Object.keys(after).filter(k=>String(before[k])!==String(after[k]));
    log.idle.push({ms:t-start,dt,timeout:options?.timeout,remaining,changed});
   },options);
  }
  const observe=()=>{
   const now=performance.now();
   const [mode,phase]=label.textContent.split(' · ');
   if(mode==='TOUR'){
    const stats=planetProbe.stats(),terrain=stats.terrain;
    const dt=now-previous;
    log.frames++;
    log.maxGap=Math.max(log.maxGap,dt);
    if(dt>50)log.gaps.push({phase,ms:now-start,dt});
    if(phase!==log.shots.at(-1)?.phase)log.shots.push({phase,ms:now-start,stats});
    if(terrain.lastBuild&&terrain.lastBuild!==build){
     build=terrain.lastBuild;
     log.builds.push({ms:now-start,phase,...build});
    }
    const {x,y,alt}=planetProbe.nav();
    if(trace&&alt<1400){
     const anchors=planetProbe.propsAnchors();
     for(const [band,{extent,range}] of Object.entries(bands)){
      if(alt>=range)continue;
      // Horizontal footprint over a flat surface. Slopes, occlusion,
      // density and the shader's fade change actual visibility.
      const [a,b]=anchors[band];
      const margin=extent-Math.sqrt(range*range-alt*alt)-Math.hypot(x-a,y-b);
      const record=log.coverage[band]??={minimum:Infinity,outside:0,frames:0};
      record.frames++;
      if(margin<0)record.outside++;
      if(margin<record.minimum)Object.assign(record,{minimum:margin,ms:now-start,alt,x,y,a,b});
     }
    }
    if(alt<16000&&(!terrain.bytes||terrain.pending))log.missing??={alt,phase,terrain};
   }else if(log.frames){
    log.end={ms:now-start,mode,stats:planetProbe.stats(),
     waits:performance.getEntriesByName('aster:tour:site-wait').length};
    return;
   }
   previous=now;
   requestAnimationFrame(observe);
  };
  window.addEventListener('keydown',()=>{
   previous=start=performance.now();
   requestAnimationFrame(observe);
  },{once:true,capture:true});
 },{trace:process.env.PLANET_IDLE==='1',bands:propBands});
 try{
  await page.keyboard.press('c');
  await page.waitForFunction(()=>window.director.end,null,{timeout:145000});
 }finally{
  if(finish)await finish();
 }
 const result=await page.evaluate(()=>window.director);
 await writeFile(dir+'/run.json',JSON.stringify({revision:process.env.PLANET_REVISION??'working-tree',
  browser:browser.version(),errors,...result},null,2));
 if(result.coverage){
  const placement=result.idle.filter(task=>task.timeout!==60);
  assert.ok(placement.length>0);
  assert.deepEqual(Object.keys(result.coverage).sort(),Object.keys(propBands).sort());
  console.log({placement:placement.length,totalMs:placement.reduce((sum,r)=>sum+r.dt,0),
   longestMs:Math.max(...placement.map(t=>t.dt)),coverage:result.coverage});
  if(process.env.PLANET_EXPECT_COVERAGE==='1'){
   for(const [band,row] of Object.entries(result.coverage))assert.equal(row.outside,0,band);
  }
 }
 const {frames,maxGap,shots,gaps,builds,end,missing}=result;
 console.log({frames,maxGap,phases:shots.length,builds,elapsed:end.ms,
  worst:gaps.sort((a,b)=>b.dt-a.dt).slice(0,5)});
 assert.equal(shots.length,12);
 assert.equal(end.mode,'ORBIT');
 assert.ok(end.ms>=90000&&end.ms<=120000);
 assert.equal(missing,undefined);
 assert.equal(end.waits,0);
 if(process.env.PLANET_EXPECT_STAGED==='1')assert.equal(builds.length,3);
 assert.equal(end.stats.terrain.bytes,0);
 assert.ok(!end.stats.terrain.pending&&!end.stats.terrain.workerBusy);
 for(const {stats} of shots){
  assert.equal(stats.quality,'high');
  assert.deepEqual(stats.resolution,[1920,1080]);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
