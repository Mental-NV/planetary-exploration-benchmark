import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-tour-water';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('h');
 const result=await page.evaluate(()=>{
  for(const [id,value] of [['weather','0'],['quality','low']]){
   const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const g=document.querySelector('canvas').getContext('webgl2');
  const pixel=new Uint8Array(4);
  const sample=()=>{
   const w=g.drawingBufferWidth,h=g.drawingBufferHeight;
   const read=(x,y)=>{
    g.readPixels(Math.floor(w*x),Math.floor(h*(1-y)),1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
    return [...pixel.slice(0,3)];
   };
   return {skyControl:[.25,.5,.75].map(x=>read(x,.08)),
    foreground:[.58,.66,.74,.82,.90].flatMap(y=>[.14,.32,.5,.68,.86].map(x=>read(x,y)))};
  };
  const frames=['sky','near'].map(mode=>{
   const pose=window.planetProbe.tourSample(94,mode);
   return {mode,pose,...sample()};
  });
  window.planetProbe.tourSample(94);
  return {frames,glError:g.getError()};
 });
 const [sky,near]=result.frames;
 const differs=(a,b)=>Math.max(...a.map((value,i)=>Math.abs(value-b[i])))>12;
 const waterPixels=near.foreground.filter((p,i)=>differs(p,sky.foreground[i])).length;
 await page.screenshot({path:dir+'/tour-water.png',timeout:45000});
 await writeFile(dir+'/result.json',JSON.stringify({...result,waterPixels,errors},null,2));
 assert.deepEqual(near.pose.view,sky.pose.view);
 assert.equal(near.pose.phase,'Low over the sea');
 assert.ok(near.pose.worldAlt>6.9&&near.pose.worldAlt<7.1);
 assert.ok(near.pose.surface<0);
 assert.equal(near.skyControl.some((p,i)=>differs(p,sky.skyControl[i])),false);
 assert.equal(waterPixels,25,'Local ocean mesh must cover the foreground sample grid');
 assert.equal(result.glError,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({height:near.pose.worldAlt,waterPixels,errors}));
} finally {await browser.close();}
