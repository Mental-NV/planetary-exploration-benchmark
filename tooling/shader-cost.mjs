import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';

const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:800,height:500},deviceScaleFactor:1});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('p');
 const result=await page.evaluate(()=>{
  const quality=document.querySelector('#quality');quality.value='low';quality.dispatchEvent(new Event('change'));
  const gl=document.querySelector('canvas').getContext('webgl2');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const runs=[];
  for(const [scene,alt] of [['Orbit',50000000],['Above cloud',14500],['In cloud',3450],['Running height',2]]){
   for(const weather of ['0','.38']){
    const el=document.querySelector('#weather');el.value=weather;el.dispatchEvent(new Event('change'));
    window.planetProbe.sample(alt);gl.finish();
    const ms=[];
    for(let i=0;i<8;i++){
     const start=performance.now();
     window.planetProbe.sample(alt);gl.finish();
     ms.push(performance.now()-start);
    }
    const ordered=[...ms].sort((a,b)=>a-b);
    runs.push({scene,alt,weather,medianMs:(ordered[3]+ordered[4])/2,ms,glError:gl.getError()});
   }
  }
  return {renderer,viewport:[innerWidth,innerHeight],buffer:window.planetProbe.stats().resolution,runs};
 });
 for(const r of result.runs)assert.equal(r.glError,0);
 console.log(JSON.stringify({...result,revision:process.env.PLANET_REVISION??'working-tree',metric:'synchronized draw latency, not presented frame time'}));
} finally { await browser.close(); }
