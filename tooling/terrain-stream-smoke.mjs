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
 // CPU-rendered cloud frames can starve the input loop; the collision
 // regression does not depend on cloud rendering or framebuffer density.
 await page.evaluate(()=>{
  document.querySelector('#quality').value='low';
  document.querySelector('#weather').value='0';
 });
 const reset=await page.evaluate(()=>window.planetProbe.shiftTo(8250,190,115));
 await page.waitForFunction(()=>Math.abs(window.planetProbe.nav().x)<20);
 const done=await page.evaluate(()=>({camera:window.planetProbe.camera(),data:window.planetProbe.nav()}));
 const errorM=Math.hypot(...done.camera.map((v,i)=>v-reset[i]))*6371000;
 assert.ok(errorM<.05,errorM);
 assert.equal(done.data.alt,115);
 assert.match(await page.locator('#telemetry').textContent(),/FREE FLIGHT/);
 // Start just inside the next boundary and cross it using normal flight input.
 await page.evaluate(()=>window.planetProbe.shiftTo(7599,0,36));
 await page.keyboard.down('a');
 await page.waitForFunction(()=>window.planetProbe.lastSwap()?.moving,null,{timeout:15000});
 await page.keyboard.up('a');
 const inMotion=await page.evaluate(()=>window.planetProbe.lastSwap());
 assert.ok(inMotion.oldX>=7600&&inMotion.firstProps>0,JSON.stringify(inMotion));
 // Paused weather keeps the measured swap correction from decaying in time,
 // making this a regression for the actual world-camera clearance.
 assert.ok(Math.abs(inMotion.correction)>.05,JSON.stringify(inMotion));
 await page.keyboard.down('Control');
 await page.keyboard.down('Shift');
 await page.waitForFunction(()=>window.planetProbe.nav().grounded,null,{timeout:30000});
 await page.keyboard.up('Shift');
 await page.keyboard.up('Control');
 const clearance=await page.evaluate(()=>window.planetProbe.eyeClearance());
 assert.ok(Math.abs(clearance-2)<.001,clearance);
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>!window.planetProbe.nav().grounded&&window.planetProbe.eyeClearance()>2.2);
 await page.keyboard.up('Space');
 await page.evaluate(()=>window.planetProbe.shiftTo(8250,190,115));
 await page.keyboard.press('r');
 await page.waitForFunction(()=>document.querySelector('#telemetry').textContent.startsWith('ORBIT'),null,{timeout:7000});
 const resetCamera=await page.evaluate(()=>window.planetProbe.camera());
 assert.ok(Math.hypot(...resetCamera)>8);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({rebased:true,errorM,inMotion,clearance,stagingCancellation:true,errors}));
} finally { await browser.close(); }
