import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:720,height:480}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 const reset=await page.evaluate(()=>window.planetProbe.shiftTo(8250,190,115));
 await page.waitForFunction(()=>Math.abs(window.planetProbe.nav().x)<20);
 const done=await page.evaluate(()=>({camera:window.planetProbe.camera(),data:window.planetProbe.nav()}));
 const errorM=Math.hypot(...done.camera.map((v,i)=>v-reset[i]))*6371000;
 assert.ok(errorM<.05,errorM);
 assert.equal(done.data.alt,115);
 assert.match(await page.locator('#telemetry').textContent(),/FREE FLIGHT/);
 await page.evaluate(()=>window.planetProbe.shiftTo(8250,190,115));
 await page.keyboard.press('r');
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.startsWith('ORBIT'),null,{timeout:7000});
 const resetCamera=await page.evaluate(()=>window.planetProbe.camera());
 assert.ok(Math.hypot(...resetCamera)>8);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({rebased:true,errorM,stagingCancellation:true,errors}));
} finally { await browser.close(); }
