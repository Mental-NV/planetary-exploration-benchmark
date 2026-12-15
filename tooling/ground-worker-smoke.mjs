import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:4173/');
 const cases=await page.evaluate(async()=>{
  const {fromGeo,seedFromText}=await import('/src/world.js');
  const {meshHeight}=await import('/src/ground.js');
  const {scatterSurface}=await import('/src/surface-props.js');
  const {landingFrame,landingPoint,makeRingSource}=await import('/src/landing.js');
  const worker=new Worker('/src/ground-worker.js',{type:'module'});
  try{
   const rows=[];
   for(const [word,lat,lon] of [['Aster',.31,.53],['Voyager',-.73,1.48]]){
    const seed=seedFromText(word),target=landingFrame(landingPoint(fromGeo(lat,lon),seed));
    const expected=makeRingSource(target,seed,21);
    const {rings,props}=await new Promise((resolve,reject)=>{
     let rings;
     worker.onmessage=({data})=>{if(data.rings)rings=data.rings;else if(Object.hasOwn(data,'props'))resolve({rings,props:data.props});};
     worker.onerror=reject;worker.postMessage({id:seed,target,seed,levels:21});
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
    const control=scatterSurface(target,seed,(x,y)=>meshHeight(rings,x,y));
    const propsExact=Object.entries(control).every(([k,a])=>a.length===props[k].length&&a.every((v,i)=>Object.is(v,props[k][i])));
    rows.push({word,bytes,exact,propsExact});
   }
   return rows;
  }finally{worker.terminate();}
 });
 assert.equal(cases.length,2);
 assert.ok(cases.every(x=>x.exact&&x.propsExact&&x.bytes===288072),JSON.stringify(cases));
 console.log(JSON.stringify(cases));
}finally{await browser.close();}
