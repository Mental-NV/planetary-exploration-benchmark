import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-river';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 await page.locator('summary').filter({hasText:/^Environment & telemetry$/}).click();
 await page.locator('#destination').selectOption('River valley');
 assert.match(await page.locator('#status').textContent(),/River valley landing site/);
 await page.locator('summary').filter({hasText:/^Environment & telemetry$/}).click();
 await page.keyboard.press('h');
 await page.evaluate(()=>{const el=document.querySelector('#weather');el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}));});
 const capture=async (a,regional,file)=>{
  const scene=await page.evaluate(([a,r])=>window.planetProbe.riverScene(a,r),[a,regional]);
  await page.screenshot({path:dir+'/'+file+'.png'});
  return scene;
 };
 const distant=await capture(58000,true,'regional');
 const bank=await capture(790,false,'bank');
 assert.ok(distant.wet&&!bank.wet);
 const pre=await page.evaluate(()=>window.planetProbe.riverSamples());
 await page.evaluate(()=>window.planetProbe.shiftTo(7599,0,790));
 await page.keyboard.down('a');
 await page.waitForFunction(()=>window.planetProbe.lastSwap()?.moving,null,{timeout:18000});
 await page.keyboard.up('a');
 const post=await page.evaluate(()=>window.planetProbe.riverSamples());
 for(const samples of [pre,post]){
  assert.ok(Math.abs(samples.center.meters-samples.level)<4,JSON.stringify(samples));
  assert.ok(samples.center.wet&&samples.center.waterline<0,JSON.stringify(samples));
  for(const s of [samples.west,samples.east])assert.ok(!s.wet&&s.waterline>0,JSON.stringify(samples));
 }
 assert.ok(Math.abs(pre.center.meters-post.center.meters)<4);
 let realLanding=null;
 if(process.env.PLANET_REAL_RIVER==='1'){
  await page.keyboard.press('r');
  await page.keyboard.press('h');
  await page.locator('summary').filter({hasText:/^Environment & telemetry$/}).click();
  await page.locator('#quality').selectOption('low');
  await page.locator('#destination').selectOption('River valley');
  await page.getByRole('button',{name:'Descend to selected site'}).click();
  await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('GROUND · 2.0 m'),null,{timeout:45000});
  realLanding=await page.evaluate(()=>({nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance()}));
  assert.ok(Math.hypot(...realLanding.nav.geo.map((p,i)=>p-bank.geo[i]))<1e-6);
  assert.ok(Math.abs(realLanding.clearance-2)<.001);
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({distant,bank,pre,post,realLanding,errors}));
} finally { await browser.close(); }
