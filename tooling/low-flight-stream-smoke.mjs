import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {streamRadius} from '../src/navigation.js';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 await page.keyboard.press('p');
 await page.evaluate(()=>{
  document.querySelector('#quality').value='low';
  document.querySelector('#weather').value='0';
 });
 const results=[];
 for(const alt of [8,12,22]){
  await page.keyboard.press('r');
  const radius=streamRadius(alt);
  await page.evaluate(([x,a])=>window.planetProbe.shiftTo(x,0,a),[radius-.5,alt]);
  // Default heading is south, so A increases local x.
  await page.keyboard.down('a');
  await page.waitForFunction(()=>window.planetProbe.lastSwap()?.moving,null,{timeout:20000});
  await page.keyboard.up('a');
  const swap=await page.evaluate(()=>window.planetProbe.lastSwap());
  const errorM=Math.hypot(...swap.priorView.eye.map((v,i)=>v-swap.nextView.eye[i]))*6371000;
  assert.ok(errorM<.05,JSON.stringify({errorM,swap}));
  assert.ok(swap.oldX>=radius&&swap.firstProps>0);
  await page.keyboard.down('Control');
  await page.waitForFunction(()=>window.planetProbe.nav().grounded,null,{timeout:20000});
  await page.keyboard.up('Control');
  const landing=await page.evaluate(()=>window.planetProbe.eyeClearance());
  assert.ok(Math.abs(landing-2)<.001,landing);
  results.push({alt,radius,swapDistance:swap.oldX,errorM,correction:swap.correction,landing});
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({results,errors}));
} finally { await browser.close(); }
