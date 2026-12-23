import {launchBrowser,demoURL} from './headless-browser.mjs';
import assert from 'node:assert/strict';
const browser=await launchBrowser();
try{
 const page=await browser.newPage();
 await page.goto(demoURL);
 const cases=await page.evaluate(async()=>{
  const {fromGeo,seedFromText}=await import('/src/world.js');
  const {meshHeight}=await import('/src/ground.js');
  const {scatterSurface}=await import('/src/surface-props.js');
  const {landingFrame,landingPoint,makeRingSource}=await import('/src/landing.js');
  const {terrainSource}=await import('/src/refinement.js');
  const worker=new Worker('/src/ground-worker.js',{type:'module'});
  try{
   const rows=[];
   for(const [word,lat,lon,site] of [
    ['Aster',.31,.53],['Voyager',-.73,1.48],
    ['Night',.06988288970020505,-.07270860830244578,'cape'],
    ['Aster',-3.5*Math.PI/180,104.5*Math.PI/180,'dunes'],
    ['Aster',.1290780647771925,1.8867611990834436,'river rocks'],
    ['Voyager',.7713617508227565,.8416324045801912,'exposed slope'],
    ['Voyager',.766736189273968,.8491802770531802,'spillway']
   ]){
    const seed=seedFromText(word),d=fromGeo(lat,lon);
    const target=landingFrame(site?d:landingPoint(d,seed));
    const expected=terrainSource(target,seed,21,'low');
    const regular=makeRingSource(target,seed,21);
    const {rings,props}=await new Promise((resolve,reject)=>{
     let rings;
     worker.onmessage=({data})=>{if(data.rings)rings=data.rings;else if(Object.hasOwn(data,'props'))resolve({rings,props:data.props});};
     worker.onerror=reject;worker.postMessage({id:seed,target,seed,levels:21,quality:'low'});
    });
    let bytes=0,exact=rings.length===21;
    rings.forEach((r,l)=>{
     const reference=!site&&l<11?regular(l):expected(l);
     exact&&=JSON.stringify(reference.batches)===JSON.stringify(r.batches);
     exact&&=!!r.tree===!!reference.tree;
     for(const key of reference.tree?['data','indices','tree']:['data','indices']){
      const a=new Uint8Array(r[key].buffer),b=new Uint8Array(reference[key].buffer);
      bytes+=a.length;
      exact&&=a.length===b.length&&a.every((v,i)=>v===b[i]);
     }
    });
    const control=scatterSurface(target,seed,(x,y)=>meshHeight(rings,x,y));
    if(site==='river rocks'&&!control.riverRock.length)throw Error('Missing river rocks');
    if(site==='exposed slope'&&!control.windPine.length)throw Error('Missing wind-shaped trees');
    const propsExact=Object.entries(control).every(([k,a])=>a.length===props[k].length&&a.every((v,i)=>Object.is(v,props[k][i])));
    rows.push({word,site,bytes,exact,propsExact,trees:rings.filter(r=>r.tree).length});
   }
   return rows;
  }finally{worker.terminate();}
 });
 assert.equal(cases.length,7);
 assert.ok(cases.every(x=>x.exact&&x.propsExact&&(x.site?
  x.trees===(['river rocks','spillway','exposed slope'].includes(x.site)?18:15):
  x.trees===10&&x.bytes<2*1024*1024)),JSON.stringify(cases));
 console.log(JSON.stringify(cases));
}finally{await browser.close();}
