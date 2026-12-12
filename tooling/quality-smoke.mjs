import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 await page.locator('summary').click();
 const stats=()=>page.evaluate(()=>window.planetProbe.stats());
 assert.deepEqual((await stats()).resolution,[1920,1080]);
 await page.locator('#quality').selectOption('low');
 const low=await stats();
 assert.deepEqual(low,{resolution:[1228,691],quality:'low',cloud:6,air:6,props:{draws:0,triangles:0,instances:0}});
 await page.locator('#diagnostics').check();
 await page.locator('#perf').waitFor();
 const diag=await page.locator('#perf').textContent();
 assert.match(diag,/1228×691/);
 await page.locator('#quality').selectOption('ultra');
 const ultra=await stats();
 assert.ok(ultra.resolution[0]>1920&&ultra.cloud>low.cloud);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({low,ultra,diagnostics:true,errors}));
} finally { await browser.close(); }
