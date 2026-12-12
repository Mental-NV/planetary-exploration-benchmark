import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:960,height:600}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered,{timeout:15000});
 const state=await page.locator('html').getAttribute('data-rendered');
 assert.equal(state,'true',await page.locator('#status').textContent());
 const renderer=await page.locator('canvas').evaluate(canvas=>{
  const g=canvas.getContext('webgl2');const ext=g.getExtension('WEBGL_debug_renderer_info');
  return ext && g.getParameter(ext.UNMASKED_RENDERER_WEBGL);
 });
 await page.screenshot({path:process.env.PLANET_SCREENSHOT ?? '/tmp/aster-orbit.png'});
 await page.getByLabel('Planet seed').fill('Voyager');
 await page.getByRole('button',{name:'Regenerate'}).click();
 const first=await page.locator('#telemetry').textContent();
 await page.mouse.move(650,300);await page.mouse.wheel(0,-450);
 await page.waitForFunction(before=>document.querySelector('#telemetry').textContent!==before,first);
 await page.mouse.move(620,300);await page.mouse.down();await page.mouse.move(695,335,{steps:5});await page.mouse.up();
 await page.keyboard.press('r');
 await page.waitForFunction(before=>document.querySelector('#telemetry').textContent===before,first);
 await page.mouse.dblclick(500,290);
 await page.getByRole('button',{name:'Descend to selected site'}).waitFor();
 assert.match(await page.locator('#status').textContent(),/Landing site selected/);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({state,renderer,controls:['regenerate','wheel','orbit drag','reset'],errors}));
} finally { await browser.close(); }
