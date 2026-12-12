import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-tour';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:800,height:500}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.locator('#quality').evaluate(el=>{el.value='low';el.dispatchEvent(new Event('change',{bubbles:true}));});
 const checks=[['planetrise',0],['entry',32],['coast',55],['over-sea',70],['return',89],['final',104]];
 for(const [name,time] of checks){
  const scene=await page.evaluate(t=>window.planetProbe.tourSample(t),time);
  assert.ok(scene.phase&&scene.hasSea);
  assert.match(await page.locator('#telemetry').textContent(),/TOUR/);
  await page.screenshot({path:dir+'/'+name+'.png'});
 }
 await page.keyboard.press('r');
 await page.getByRole('button',{name:'Cinematic tour'}).click();
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('TOUR'),null,{timeout:10000});
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Cinematic tour'}).waitFor();
 assert.doesNotMatch(await page.locator('#telemetry').textContent(),/TOUR/);
 if(process.env.PLANET_REAL_TOUR==='1'){
  await page.keyboard.press('r');
  await page.getByRole('button',{name:'Cinematic tour'}).click();
  await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('Low over the sea'),null,{timeout:110000});
  await page.getByRole('button',{name:'Cinematic tour'}).waitFor({timeout:60000});
  assert.match(await page.locator('#telemetry').textContent(),/ORBIT · 50,000 km/);
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scenes:checks.length,interruption:true,realTour:process.env.PLANET_REAL_TOUR==='1',errors}));
} finally { await browser.close(); }
