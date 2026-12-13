import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-rebase-view';
const legacy=process.env.PLANET_REBASE_LEGACY==='1';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const shift=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const project=(v,d)=>[dot(v.right,d),dot(v.up,d)].map(x=>1080*x/(v.lens*dot(v.forward,d)));
try {
 const page=await browser.newPage({viewport:{width:720,height:450},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:30000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('p');
 await page.locator('#quality').evaluate(e=>e.value='low');
 await page.locator('#weather').evaluate(e=>e.value='0');
 const out=[];
 for(const look of [{yaw:Math.PI/2,pitch:0,roll:0},{yaw:0,pitch:.16,roll:0},{yaw:1,pitch:-.42,roll:.66}]){
  await page.keyboard.press('r');
  await page.evaluate(look=>window.planetProbe.shiftTo(8250,190,115,look),look);
  await page.waitForFunction(()=>!!window.planetProbe.lastSwap());
  const {priorView:a,nextView:b}=await page.evaluate(()=>window.planetProbe.lastSwap());
  const directions=[[0,0],[.2,-.12],[-.18,.15]].map(([r,u])=>a.forward.map((x,i)=>x+r*a.right[i]+u*a.up[i]));
  const projectedPx=directions.map(d=>shift(project(a,d),project(b,d)));
  const basisDelta=['forward','right','up'].map(k=>shift(a[k],b[k]));
  const eyeM=shift(a.eye,b.eye)*6371000;
  assert.ok(eyeM<.05,eyeM);
  if(!legacy){
   assert.ok(Math.max(...projectedPx)<1e-5,JSON.stringify(projectedPx));
   assert.ok(Math.max(...basisDelta)<1e-9,JSON.stringify(basisDelta));
  }
  out.push({look,eyeM,basisDelta,projectedPx});
 }
 if(legacy)assert.ok(out[0].projectedPx[0]>1,JSON.stringify(out));
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/results.json',JSON.stringify({legacy,projectionHeight:1080,out,errors},null,2));
 console.log(JSON.stringify({legacy,projectionHeight:1080,out,errors}));
} finally { await browser.close(); }
