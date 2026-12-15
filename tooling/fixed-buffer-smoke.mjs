import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const rows=[];
 for(const [query,expected] of [['?qa',[1228,691]],['?qa&fixed1080=1',[1920,1080]],['?fixed1080=1',[1228,691]]]){
  await page.goto('http://127.0.0.1:4173/'+query);
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:120000});
  const sizes=await page.evaluate(qa=>{
   document.querySelector('#weather').value='0';
   const quality=document.querySelector('#quality');
   quality.value='low';quality.dispatchEvent(new Event('change'));
   const canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2');
   const dimensions=()=>[g.drawingBufferWidth,g.drawingBufferHeight];
   const orbit=dimensions(),samples=qa?window.planetProbe.stats():null;
   if(qa)window.planetProbe.sample(2);
   return {orbit,ground:dimensions(),qa:!!window.planetProbe,shader:samples?{quality:samples.quality,cloud:samples.cloud,air:samples.air}:null};
  },query.includes('qa'));
  assert.deepEqual(sizes.orbit,expected);assert.deepEqual(sizes.ground,expected);
  if(sizes.shader)assert.deepEqual(sizes.shader,{quality:'low',cloud:6,air:6});
  rows.push({query,...sizes});
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify(rows));
} finally {await browser.close();}
