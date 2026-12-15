import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:4173/');
 const cases=await page.evaluate(async()=>{
  const {fromGeo,seedFromText}=await import('/src/world.js');
  const {landingFrame,landingPoint,makeRingSource}=await import('/src/landing.js');
  const worker=new Worker('/src/ground-worker.js',{type:'module'});
  try{
   const rows=[];
   for(const [word,lat,lon] of [['Aster',.31,.53],['Voyager',-.73,1.48]]){
    const seed=seedFromText(word),target=landingFrame(landingPoint(fromGeo(lat,lon),seed));
    const expected=makeRingSource(target,seed,21);
    const rings=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);worker.onerror=reject;
     worker.postMessage({target,seed,levels:21});
    });
    let bytes=0,exact=rings.length===21;
    rings.forEach((r,l)=>{
     const reference=expected(l);
     for(const key of ['data','indices']){
      const a=new Uint8Array(r[key].buffer),b=new Uint8Array(reference[key].buffer);
      bytes+=a.length;
      exact&&=a.length===b.length&&a.every((v,i)=>v===b[i]);
     }
    });
    rows.push({word,bytes,exact});
   }
   return rows;
  }finally{worker.terminate();}
 });
 assert.equal(cases.length,2);
 assert.ok(cases.every(x=>x.exact&&x.bytes===288072),JSON.stringify(cases));
 console.log(JSON.stringify(cases));
}finally{await browser.close();}
