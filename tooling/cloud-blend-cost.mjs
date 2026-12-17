import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
for(const fixed of [false,true]){
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4173/?qa'+(fixed?'&fixed1080=1':''));
 await page.waitForFunction(()=>window.planetProbe&&document.documentElement.dataset.rendered==='true');
 await page.keyboard.press('p');
 const report=await page.evaluate(()=>{
  for(const [id,value] of [['quality','low'],['weather','0']]){
   const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change'));
  }
  const gl=document.querySelector('canvas').getContext('webgl2');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
  const buffer=[gl.drawingBufferWidth,gl.drawingBufferHeight];
  const px=new Uint8Array(4), results=[];
  const pass=(a,m)=>{const start=performance.now();const pose=planetProbe.horizonScene(a,m);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return {ms:performance.now()-start,pose};};
  for(const a of [20000,12000,6500,4000]){
   const modes=['normal','far','sky','near'];
   for(const m of modes)pass(a,m);
   const times=Object.fromEntries(modes.map(m=>[m,[]])), poses={};
   for(let j=0;j<6;j++){
    for(const m of j%2===0?modes:[...modes].reverse()){
     const {ms,pose}=pass(a,m);times[m].push(ms);poses[m]=pose;
    }
   }
   function median(a){a=[...a].sort((a,b)=>a-b);return(a[2]+a[3])/2;}
   results.push({a,poses,times,median:Object.fromEntries(modes.map(m=>[m,median(times[m])]))});
  }
  return {renderer,buffer,error:gl.getError(),results};
 });
 assert.equal(report.error,0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify(report));
 await page.close();
}
}finally{await browser.close();}
