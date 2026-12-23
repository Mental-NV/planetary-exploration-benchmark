import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {observeGL} from './gl-observer.mjs';

const browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:700,height:420}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(observeGL);
 await page.goto('http://127.0.0.1:4173/?qa&traceLaunch=1&launchDelay=6000');
 await page.waitForFunction(()=>!!window.planetProbe);
 await page.evaluate(()=>{for(const [id,value] of [['quality','low'],['weather','0']]){const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));}});
 const baseline=await page.evaluate(()=>window.resourceSnapshot());
 const flight=page.locator('#flight');
 await flight.click();
 await page.waitForFunction(()=>performance.getEntriesByName('aster:launch:first-motion-submitted').length===1);
 await flight.click();
 await page.waitForFunction(()=>document.querySelector('#flight').textContent==='Resume flight');
 const paused=await page.evaluate(()=>window.planetProbe.nav().alt);
 await flight.click();
 await page.waitForFunction(a=>window.planetProbe.nav().alt<a*.995,paused);
 await page.locator('#seed').fill('cancel the staged launch');
 await page.locator('#regenerate').click();
 await page.waitForTimeout(6500);
 const after=await page.evaluate(()=>({nav:window.planetProbe.nav(),ready:performance.getEntriesByName('aster:launch:site-ready').length,resources:window.resourceSnapshot()}));
 assert.ok(after.nav.alt>=49_999_999);
 assert.equal(after.ready,0,'stale delayed work became ready after reseed');
 assert.deepEqual(after.resources.live,baseline.live);
 assert.deepEqual(after.resources.bytes,baseline.bytes);
 const scene=page.locator('canvas');
 const point=await scene.evaluate(el=>{
  const b=el.getBoundingClientRect();
  for(const u of [.7,.85,.95,.5])for(const v of [.5,.6,.35,.7]){
   const x=b.left+b.width*u,y=b.top+b.height*v;
   if(document.elementFromPoint(x,y)===el)return {x,y};
  }
  throw Error('No unobstructed scene position');
 });
 await page.mouse.move(point.x,point.y);
 for(let i=0;i<12&&await page.evaluate(()=>window.planetProbe.nav().alt)>=1_000_000;i++){
  await page.mouse.wheel(0,-400);
  await page.waitForTimeout(140);
 }
 const low=await page.evaluate(()=>window.planetProbe.nav().alt);
 assert.ok(low>=399_999&&low<1_000_000,'expected zoom to reach an orbit below 1,000 km, got '+low);
 await flight.click();
 await page.waitForFunction(a=>window.planetProbe.nav().alt<a*.995,low);
 const start=await page.evaluate(()=>({ready:performance.getEntriesByName('aster:launch:site-ready').length,resources:window.resourceSnapshot()}));
 // The 400 km wheel limit is still above the 155 km deferred preparation threshold.
 assert.equal(start.ready,0);
 assert.equal(start.resources.live.Buffer,baseline.live.Buffer);
 await page.waitForFunction(()=>performance.getEntriesByName('aster:launch:site-ready').length===1);
 assert.ok(await page.evaluate(()=>planetProbe.stats().terrain.bytes>0));
 await page.keyboard.press('r');
 await page.evaluate(()=>planetProbe.manualAt(23000));
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>planetProbe.nav().global);
 await page.keyboard.up('Space');
 await page.keyboard.press('o');
 const restart=await page.evaluate(()=>{
  const alt=planetProbe.nav().alt;
  document.querySelector('#flight').click();
  return {alt,terrain:planetProbe.stats().terrain,phase:planetProbe.nav().phase};
 });
 assert.ok(restart.alt<155000);
 assert.equal(restart.phase,'descent');
 assert.ok(restart.terrain.bytes>0&&!restart.terrain.pending,'low orbit requires terrain immediately');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({paused,low,staleReady:after.ready,restart,errors}));
}finally{await browser.close();}
