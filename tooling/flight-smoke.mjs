import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-flight';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe || document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 const sample=(a)=>page.evaluate(a=>window.planetProbe.sample(a),a);
 for(const [label,a] of [['orbit',50000000],['atmosphere',26000],['regional',13000],['lower',1200],['approach',25],['surface',2],['return',50000000]]){
   const data=await sample(a);
   assert.equal(data.alt,a);
   await page.screenshot({path:dir+'/'+label+'.png'});
 }
 if(process.env.PLANET_REAL_FLIGHT==='1'){
   await page.keyboard.press('r');
   await page.keyboard.press('p');
   await page.locator('#quality').evaluate(el=>{el.value='low';el.dispatchEvent(new Event('change',{bubbles:true}));});
   await page.getByRole('button',{name:'Descend'}).click();
   await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('GROUND · 2.0 m'),null,{timeout:45000});
   const before=await page.evaluate(()=>window.planetProbe.nav());
   await page.keyboard.down('w');
   await page.waitForFunction(b=>Math.hypot(window.planetProbe.nav().x-b.x, window.planetProbe.nav().y-b.y)>.25,before);
   await page.keyboard.up('w');
   assert.equal((await page.evaluate(()=>window.planetProbe.nav())).alt,2);
   await page.keyboard.down('Space');
   await page.waitForFunction(()=>window.planetProbe.nav().alt>2.7);
   await page.keyboard.up('Space');
   await page.keyboard.down('Control');
   await page.waitForFunction(()=>window.planetProbe.nav().grounded);
   await page.keyboard.up('Control');
   await page.getByRole('button',{name:'Return to orbit'}).click();
   await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.includes('50,000 km'),null,{timeout:45000});
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({screenshots:7,endpoints:'50000000/2/50000000',realFlight:process.env.PLANET_REAL_FLIGHT==='1',errors}));
} finally { await browser.close(); }
