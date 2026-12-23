// Run against npm start with desktop Chrome and the optional playwright-core.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {basinForSeed} from '../src/inland-water.js';
import {seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/journey';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({
 executablePath:process.env.PLANET_CHROMIUM??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 headless:process.env.PLANET_HEADLESS!=='0'
});
const errors=[],samples=[];
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
const report={browser:browser.version(),revision:process.env.PLANET_REVISION,errors,samples};
async function capture(name){
 const sample=await page.evaluate(()=>{
  const gl=document.querySelector('#sky').getContext('webgl2');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),error:gl.getError(),stats:planetProbe.stats(),
   view:planetProbe.view(),nav:planetProbe.nav(),environment:planetProbe.environment?.(),telemetry:document.querySelector('#telemetry').textContent};
 });
 assert.equal(sample.error,0);
 samples.push({name,...sample});
 await page.screenshot({path:dir+'/'+name+'.png'});
 console.log(name,sample.telemetry);
}
try{
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await capture('startup');
 await page.keyboard.press('h');
 for(const [name,pose] of Object.entries({
  ridge:{site:'mountain',altitude:240,pitch:.04,light:'morning'},
  forest:{site:'Temperate forest',altitude:2},sea:{site:'sea',altitude:7},
  cloud:{site:'land',altitude:3800},blend:{site:'land',altitude:9500,pitch:.2}
 })){
  await page.evaluate(p=>planetProbe.galleryPose(p),pose);
  await capture(name);
 }
 const reed=basinForSeed(seedFromText('Aster'));
 for(const [name,y,h] of [['network',-24000,148000],['confluence',reed.junction,12000],['bank',reed.mouth+6500,250]]){
  await page.evaluate(([y,h])=>planetProbe.watershedScene('Reed',y,h),[y,h]);
  await capture(name);
 }
 await page.keyboard.press('r');
 await page.locator('#quality').evaluate(el=>{el.value='low';el.dispatchEvent(new Event('change'));});
 report.takeovers=[];
 for(const t of [44,61.99,62.01,72,84.49,84.51,94,101]){
  const before=await page.evaluate(t=>{
   // Observe synchronously after the controller's own key handler. A
   // subsequent animation callback may already include coasting motion.
   window.addEventListener('keydown',()=>{
    window.atTakeover={pose:planetProbe.view(),env:planetProbe.environment()};
   },{once:true});
   return {pose:planetProbe.tourSample(t).view,env:planetProbe.environment()};
  },t);
  await page.keyboard.press('Escape');
  const after=await page.evaluate(()=>window.atTakeover);
  assert.deepEqual(before.env,after.env);
  const delta=k=>Math.hypot(...before.pose[k].map((v,i)=>v-after.pose[k][i]));
  const m=delta('eye')*6371000,axis=Math.max(...['forward','right','up'].map(delta));
  assert.ok(m<.01&&axis<1e-6,JSON.stringify({t,m,axis}));
  report.takeovers.push({t,m,axis});
 }
 await page.keyboard.press('r');
 await page.setViewportSize({width:853,height:491});
 await page.mouse.move(571,282);await page.mouse.wheel(0,-3500);
 await page.mouse.dblclick(571,282);
 await page.keyboard.press('h');
 const marker=await page.locator('#marker').boundingBox();
 assert.ok(marker&&Math.hypot(marker.x+marker.width/2-571,marker.y+marker.height/2-282)<1);
 await page.keyboard.press('h');
 assert.equal(await page.locator('#status').isVisible(),false);
 await page.keyboard.press('r');
 await page.evaluate(()=>{
  document.querySelector('#weather').value='0';
  planetProbe.walkTo(31,0);
  planetProbe.streamTrace(true);
 });
 await page.keyboard.down('a');
 await page.waitForFunction(()=>planetProbe.lastSwap()?.walking);
 await page.keyboard.up('a');
 report.swap=await page.evaluate(()=>({stats:planetProbe.stats(),swap:planetProbe.lastSwap(),trace:planetProbe.streamTrace('stop')}));
 await page.waitForFunction(()=>planetProbe.stats().terrain.previousWeight===0);
 assert.ok(Math.abs(await page.evaluate(()=>planetProbe.eyeClearance())-2)<.001);
 assert.ok(report.swap.trace.frames.every(f=>Math.abs(f.clearance-2)<.001));
 assert.equal(await page.evaluate(()=>document.querySelector('#sky').getContext('webgl2').getError()),0);
 console.log(report.swap.stats.terrain);
 await page.goto('http://127.0.0.1:4173/?qa&ldr');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 assert.equal(await page.evaluate(()=>planetProbe.stats().hdr),false);
 await page.evaluate(()=>{
  document.querySelector('#quality').value='low';
  planetProbe.galleryPose({site:'sea',altitude:7});
 });
 await capture('fallback');
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 await browser.close();
}
