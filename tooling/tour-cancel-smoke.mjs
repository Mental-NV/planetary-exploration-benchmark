import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS} from '../src/world.js';

const browser=await launchBrowser(),errors=[];
try{
 const page=await browser.newPage({viewport:{width:800,height:500}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.addInitScript(()=>{
  // Hold each request so the input definitely arrives during preparation.
  const Native=window.Worker;
  const jobs=window.jobs={posted:0,terminated:0};
  window.Worker=class extends Native{
   postMessage(){jobs.posted++;}
   terminate(){jobs.terminated++;super.terminate();}
  };
 });
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.evaluate(()=>{
  // The virtual clock does not retain User Timing entries.
  const mark=performance.mark.bind(performance);
  window.siteWaits=0;
  performance.mark=(name,...args)=>{
   if(name==='aster:tour:site-wait')window.siteWaits++;
   return mark(name,...args);
  };
 });
 const capture=()=>page.evaluate(()=>({view:planetProbe.view(),env:planetProbe.environment(),
  terrain:planetProbe.stats().terrain,alt:planetProbe.nav().alt,jobs:window.jobs,
  label:document.querySelector('#telemetry').textContent}));
 for(const [ms,key] of [[1000,'Escape'],[59600,'Escape'],[82500,'Escape'],[1000,'r']]){
  await page.keyboard.press('r');
  await page.keyboard.press('c');
  await page.clock.fastForward(ms);
  const prior=await capture();
  assert.match(prior.label,/^TOUR/);
  assert.ok(prior.terrain.pending&&prior.terrain.workerBusy);
  if(ms===82500){
   // The next sample is in local terrain, but the worker is still stalled.
   await page.clock.fastForward(11000);
   assert.deepEqual(await capture(),prior);
   assert.equal(await page.evaluate(()=>window.siteWaits),1);
  }
  await page.keyboard.press(key);
  const next=await capture();
  assert.doesNotMatch(next.label,/^TOUR/);
  assert.equal(next.jobs.posted,next.jobs.terminated);
  assert.ok(!next.terrain.pending&&!next.terrain.workerBusy&&!next.terrain.bytes);
  if(key==='Escape'){
   assert.deepEqual(next.env,prior.env);
   assert.equal(next.view.lens,prior.view.lens);
   for(const axis of ['eye','forward','right','up']){
    const change=Math.hypot(...next.view[axis].map((x,i)=>x-prior.view[axis][i]));
    assert.ok(axis==='eye'?change*RADIUS<.01:change<1e-6,axis);
   }
  }else assert.equal(next.alt,50000000);
  console.log(ms,key,prior.label,next.jobs);
 }
 await page.clock.fastForward(13000);
 const settled=await capture();
 assert.ok(!settled.terrain.bytes&&!settled.terrain.pending&&!settled.terrain.workerBusy);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
