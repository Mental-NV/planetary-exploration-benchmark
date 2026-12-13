import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-atmosphere';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:800,height:500}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 await page.keyboard.press('h');
 await page.evaluate(()=>{
  for(const [id,value,event] of [['weather','0','change'],['quality','low','change'],['vegetation',false,'change']]){
   const el=document.getElementById(id);
   if(typeof value==='boolean')el.checked=value;else el.value=value;
   el.dispatchEvent(new Event(event,{bubbles:true}));
  }
 });
 const snap=(name)=>page.screenshot({path:dir+'/'+name+'.png',timeout:45000});
 await snap('orbit');
 for(const [name,alt] of [['upper-horizon',38000],['approach',12000],['below',2700],['ground',2]]){
  await page.evaluate(a=>window.planetProbe.sample(a),alt);
  await snap(name);
 }
 // Fixed pose, only solar hour changes. Keep this independent of the
 // historical orbit cutoff and the longitudinal position of the terrain.
 const stills=[];
 for(const hr of [12,6,0]){
  await page.evaluate(h=>window.planetProbe.mountainScene(420,h),hr);
  stills.push(await snap('light-'+hr));
 }
 assert.notDeepEqual(stills[0],stills[1]);
 assert.notDeepEqual(stills[1],stills[2]);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scenes:8,errors}));
} finally { await browser.close(); }
