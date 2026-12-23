import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {RADIUS,unit} from '../src/world.js';
const browser=await launchBrowser();
try {
 const page=await browser.newPage({viewport:{width:800,height:500}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.locator('#quality').evaluate(el=>{el.value='low';el.dispatchEvent(new Event('change',{bubbles:true}));});
 await page.locator('#solar-rate').evaluate(el=>{el.value='900';el.dispatchEvent(new Event('change'));});
 const snapshot=()=>page.evaluate(()=>({view:planetProbe.view(),env:planetProbe.environment(),nav:planetProbe.nav()}));
 const moved=state=>page.waitForFunction(eye=>planetProbe.view().eye.some((v,i)=>v!==eye[i]),state.view.eye,{timeout:5000});
 async function checkPause(mode){
  const start=await snapshot();
  await page.keyboard.down('w');
  await moved(start);
  await page.keyboard.press('p');
  const paused=await snapshot();
  assert.match(await page.locator('#hints').textContent(),/P to resume/);
  await page.mouse.move(600,250);
  await page.mouse.down();
  await page.mouse.move(660,280);
  await page.mouse.up();
  await page.waitForTimeout(500);
  assert.deepEqual(await snapshot(),paused,mode+' changed while paused');
  await page.keyboard.press('p');
  await moved(paused);
  await page.keyboard.up('w');
  const resumed=await snapshot();
  assert.ok(resumed.env.seconds>paused.env.seconds&&resumed.env.solarHours!==paused.env.solarHours);
 }
 async function checkFocusRelease(key,focus){
  if(key==='Escape'){
   await page.mouse.move(600,250);
   await page.mouse.down();
  }
  const start=await snapshot();
  await page.keyboard.down('Space');
  await page.waitForFunction(a=>planetProbe.nav().alt>a,start.nav.alt);
  await page.keyboard.press(key);
  assert.equal(await page.evaluate(()=>document.activeElement.id),focus);
  const released=await snapshot();
  if(key==='Escape'){
   await page.mouse.move(680,290);
   await page.mouse.up();
   await page.keyboard.down('Space'); // auto-repeat while the original press is still held
  }
  await page.waitForFunction(t=>planetProbe.environment().seconds>t+.25,released.env.seconds);
  await page.keyboard.up('Space');
  const idle=await snapshot();
  assert.equal(idle.nav.alt,released.nav.alt,'climb continued on '+focus);
  assert.deepEqual(idle.view.forward,released.view.forward,'drag continued on '+focus);
 }
 const at=a=>page.evaluate(a=>window.planetProbe.manualAt(a),a);
 await at(100);
 await checkFocusRelease('Escape','panel-toggle');
 await checkFocusRelease('Tab','seed');
 await page.mouse.click(600,250);
 await page.evaluate(()=>window.planetProbe.walkTo(0,0));
 await page.keyboard.press('h');
 assert.equal(await page.locator('aside').isVisible(),false);
 await page.keyboard.press('Tab');
 assert.equal((await snapshot()).nav.grounded,false,'Tab must work during a HUD-free flight');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'sky');
 await page.keyboard.press('Tab');
 await page.waitForFunction(()=>planetProbe.nav().grounded,null,{timeout:5000});
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('aside').isVisible(),true);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'panel-toggle');
 await page.mouse.click(600,250);
 await checkPause('walking');
 await at(100);
 await checkPause('local flight');
 await at(22990);
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>window.planetProbe.nav().global);
 await page.keyboard.up('Space');
 const before=await page.evaluate(()=>window.planetProbe.nav());
 await page.keyboard.down('w');
 await page.waitForFunction(g=>Math.hypot(...window.planetProbe.nav().geo.map((v,i)=>v-g[i]))>.0001,before.geo);
 await page.keyboard.up('w');
 const wide=await page.evaluate(()=>window.planetProbe.nav());
 assert.ok(wide.global);
 assert.match(await page.locator('#telemetry').textContent(),/GLOBAL FLIGHT/);
 await checkPause('global flight');
 await at(17990);
 await page.keyboard.down('Control');
 await page.waitForFunction(()=>!window.planetProbe.nav().global);
 await page.keyboard.up('Control');
 const after=await page.evaluate(()=>window.planetProbe.nav());
 assert.ok(after.alt<18000);
 assert.ok(Math.hypot(...after.geo.map((v,i)=>v-wide.geo[i]))<.01);
 await at(22990);
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>planetProbe.nav().global);
 await page.keyboard.up('Space');
 await page.keyboard.press('o');
 assert.match(await page.locator('#telemetry').textContent(),/^ORBIT/);
 const environment=page.getByText('Environment & telemetry',{exact:true});
 await environment.click();
 await page.locator('#destination').selectOption('Reed river mouth');
 await environment.click();
 const {orbit,descent,target}=await page.evaluate(()=>{
  const orbit=planetProbe.view(),target=planetProbe.target();
  document.querySelector('#flight').click();
  planetProbe.redraw(); // Observe t=0 before the first animation callback.
  return {orbit,descent:planetProbe.view(),target};
 });
 const delta=k=>Math.hypot(...orbit[k].map((x,i)=>x-descent[k][i]));
 const jump=delta('eye')*RADIUS;
 assert.ok(target);
 assert.ok(jump<.01,'orbit to descent moved the eye by '+jump+' m');
 for(const axis of ['forward','right','up'])assert.ok(delta(axis)<1e-6,axis);
 assert.equal(orbit.lens,descent.lens);
 await page.waitForFunction(()=>planetProbe.nav().alt<16000);
 const entry=await snapshot();
 assert.ok(entry.nav.alt>15000);
 const miss=Math.hypot(...unit(entry.view.eye).map((v,i)=>v-target[i]))*RADIUS;
 assert.ok(miss<.01,'destination mesh appeared '+miss+' m from the target');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({focusRelease:true,manualPause:true,globalMotion:true,localReentry:true,jump,miss,errors}));
} finally { await browser.close(); }
