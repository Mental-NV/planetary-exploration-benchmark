import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/momentum';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('h');
 for(const t of [14.5,37,44,51,60.5,61.99,62.01,70.5,73.75,83.5,84.49,84.51,91,95.3,100.2,103,110,112.5]){
  const capture=()=>page.evaluate(()=>({view:planetProbe.view(),env:planetProbe.environment(),
   stats:planetProbe.stats(),error:document.querySelector('#sky').getContext('webgl2').getError()}));
  const {prior,before}=await page.evaluate(t=>{
   const prior=planetProbe.tourSample(t-.001).view;
   planetProbe.tourSample(t);
   return {prior,before:{view:planetProbe.view(),env:planetProbe.environment()}};
  },t);
  await page.keyboard.press('Escape');
  const manual=await capture();
  await page.keyboard.press('p');
  await page.clock.fastForward(16);
  const next=await capture(),dt=next.env.seconds-manual.env.seconds;
  assert.ok(dt>0&&dt<.05);
  const coast=-Math.expm1(-12*dt)/(12*dt);
  const deltas={};
  for(const key of ['eye','forward','right','up']){
   const scale=key==='eye'?RADIUS:1;
   const shift=manual.view[key].map((v,i)=>scale*(v-before.view[key][i]));
   const speed=before.view[key].map((v,i)=>scale*(v-prior[key][i])/.001);
   const observed=next.view[key].map((v,i)=>scale*(v-manual.view[key][i])/dt);
   const mismatch=Math.hypot(...speed.map((v,i)=>coast*v-observed[i]));
   deltas[key]={shift:Math.hypot(...shift),speed:Math.hypot(...speed),mismatch};
  }
  samples.push({t,dt,deltas,prior,before,manual,next});
  assert.equal(manual.error,0);assert.equal(next.error,0);
  assert.deepEqual(manual.env,before.env);assert.equal(manual.view.lens,before.view.lens);
  assert.deepEqual(manual.stats.resolution,[1920,1080]);
  const {eye,...axes}=deltas;
  console.log(t,dt.toFixed(3),(eye.mismatch/eye.speed).toFixed(4),
    Math.max(...Object.values(axes).map(a=>a.mismatch)).toFixed(5));
 }
 for(const {t,deltas:{eye,...axes}} of samples){
  assert.ok(eye.shift<.01);
  assert.ok(eye.mismatch<.03*eye.speed,JSON.stringify({t,eye}));
  for(const axis of Object.values(axes)){
   assert.ok(axis.shift<.05*Math.PI/180);
   assert.ok(axis.mismatch<.003+.03*axis.speed,JSON.stringify({t,axis}));
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
