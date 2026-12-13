import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?qa');
 const ready=()=>page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:45000});
 await ready();
 await page.evaluate(()=>{
  for(const [id,value] of [['weather','0'],['quality','low']]){
   const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change'));
  }
 });
 await page.getByRole('button',{name:'Descend',exact:true}).click({timeout:90000});
 const extension=await page.evaluate(()=>{
  const g=document.querySelector('canvas').getContext('webgl2');
  const ext=g.getExtension('WEBGL_lose_context');
  if(!ext)return null;
  const phase=window.planetProbe.nav().phase;
  if(phase==='descent')ext.loseContext();
  return phase;
 });
 assert.equal(extension,'descent','loss injection must happen during descent');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='lost',null,{timeout:45000});
 const from=await page.evaluate(()=>window.planetProbe.nav());
 await page.waitForTimeout(1400);
 const to=await page.evaluate(()=>window.planetProbe.nav());
 assert.deepEqual(to,from);
 assert.ok(await page.locator('#flight').isDisabled());
 assert.match(await page.locator('#status').textContent(),/Graphics context lost/);
 await page.getByRole('button',{name:'Reload demo'}).click({timeout:45000});
 await ready();
 const restored=await page.evaluate(()=>{
  const c=document.querySelector('canvas'),g=c.getContext('webgl2');
  window.planetProbe.redraw();const p=new Uint8Array(4);g.readPixels(c.width>>1,c.height>>1,1,1,g.RGBA,g.UNSIGNED_BYTE,p);
  return {loss:g.isContextLost(),pixel:[...p],alt:window.planetProbe.nav().alt,error:g.getError()};
 });
 assert.ok(!restored.loss&&restored.error===0&&Math.max(...restored.pixel.slice(0,3))>8&&restored.alt===50000000);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({injected:true,frozen:from,restored,errors}));
} finally { await browser.close(); }
