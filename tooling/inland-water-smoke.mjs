import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-lake';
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
 await page.locator('#destination').selectOption('Lake shore');
 assert.match(await page.locator('#status').textContent(),/Lake shore landing site/);
 await page.locator('summary').filter({hasText:/^Environment & telemetry$/}).click();
 await page.keyboard.press('h');
 await page.evaluate(()=>{const el=document.querySelector('#weather');el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}));});
 const capture=async (a,site,file)=>{
  const scene=await page.evaluate(([a,b])=>window.planetProbe.lakeScene(a,b),[a,site]);
  await page.screenshot({path:dir+'/'+file+'.png'});
  return scene;
 };
 const distant=await capture(26000,'water','regional');
 const shore=await capture(20,'shore','shore');
 assert.ok(distant.wet&&!shore.wet);
 assert.equal(shore.level,distant.level);
 const dry=await capture(20,'dry','dry-control');
 assert.ok(!dry.wet&&dry.local===0);
 await capture(46,'water','above-water');
 const pre=await page.evaluate(()=>window.planetProbe.lakeSamples());
 await page.evaluate(()=>window.planetProbe.shiftTo(7599,0,46));
 await page.keyboard.down('a');
 await page.waitForFunction(()=>window.planetProbe.lastSwap()?.moving,null,{timeout:18000});
 await page.keyboard.up('a');
 const post=await page.evaluate(()=>window.planetProbe.lakeSamples());
 for(const samples of [pre,post]){
  assert.ok(Math.abs(samples.inside.meters-samples.level)<.35,JSON.stringify(samples));
  assert.ok(samples.inside.waterline<0&&samples.outside.waterline>0,JSON.stringify(samples));
 }
 assert.ok(Math.abs(pre.inside.meters-post.inside.meters)<.35);
 for(const sample of [pre,post])assert.ok(Math.abs(sample.meshShore-sample.modelShore)<250,JSON.stringify(sample));
 assert.ok(Math.abs(pre.meshShore-post.meshShore)<250,JSON.stringify({pre,post}));
 await page.screenshot({path:dir+'/after-rebase.png'});
 let realLanding=null;
 if(process.env.PLANET_REAL_LAKE==='1'){
  await page.keyboard.press('r');
  await page.keyboard.press('h');
  await page.locator('summary').filter({hasText:/^Environment & telemetry$/}).click();
  await page.locator('#quality').selectOption('low');
  await page.locator('#destination').selectOption('Lake shore');
  await page.getByRole('button',{name:'Descend to selected site'}).click();
  await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('GROUND · 2.0 m'),null,{timeout:45000});
  realLanding=await page.evaluate(()=>({nav:window.planetProbe.nav(),clearance:window.planetProbe.eyeClearance()}));
  assert.ok(Math.hypot(...realLanding.nav.geo.map((p,i)=>p-shore.geo[i]))<1e-6);
  assert.ok(Math.abs(realLanding.clearance-2)<.001);
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({distant,shore,dry,pre,post,realLanding,errors}));
} finally { await browser.close(); }
