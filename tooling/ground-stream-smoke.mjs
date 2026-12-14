import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:520,height:340}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa'+(process.env.PLANET_WALK_MOUNTAIN==='1'?'#mountain':''));
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 await page.keyboard.press('p');
 await page.evaluate(()=>{
  document.querySelector('#quality').value='low';
  document.querySelector('#weather').value='0';
  if(location.hash==='#mountain')window.planetProbe.mountainScene(2);
  window.planetProbe.walkTo(31,0);
  window.planetProbe.streamTrace(true);
 });
 await page.keyboard.press('h');
 await page.mouse.move(260,170);
 await page.mouse.wheel(0,-1200);
 await page.keyboard.down('Shift');
 await page.keyboard.down('a');
 const swaps=[];
 for(let i=0;i<2;i++){
  const prior=swaps.at(-1)?.nextView.eye??null;
  await page.waitForFunction(prior=>{
   const swap=window.planetProbe.lastSwap();
   return swap?.walking&&swap.moving&&(!prior||swap.nextView.eye.some((v,i)=>v!==prior[i]));
  },prior,{timeout:60000});
  const {swap,clearance}=await page.evaluate(()=>({swap:window.planetProbe.lastSwap(),clearance:window.planetProbe.eyeClearance()}));
  assert.ok(Math.abs(clearance-2)<.001,clearance);
  for(const axis of ['forward','right','up'])
   assert.ok(Math.hypot(...swap.priorView[axis].map((v,i)=>v-swap.nextView[axis][i]))<1e-6);
  const errorM=Math.hypot(...swap.priorView.eye.map((v,i)=>v-swap.nextView.eye[i]))*6371000;
  assert.ok(errorM<=.12001&&swap.oldX>=32,JSON.stringify({errorM,swap}));
  assert.equal(swap.correction,0);
  swaps.push({...swap,errorM,clearance});
 }
 await page.keyboard.up('a');
 await page.keyboard.up('Shift');
 const trace=await page.evaluate(()=>window.planetProbe.streamTrace());
 assert.ok(trace.frames.length>10);
 assert.ok(trace.frames.every(frame=>frame.clearance===2));
 assert.match(await page.locator('#telemetry').textContent(),/GROUND/);
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>!window.planetProbe.nav().grounded&&window.planetProbe.eyeClearance()>2.2);
 await page.keyboard.up('Space');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({swaps,framesAt2m:trace.frames.length,refusals:trace.refusals,lift:true,errors}));
} finally { await browser.close(); }
