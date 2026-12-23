// Compare the drawn shoreline to the generator after changing terrain origins.
// Each pair looks down on the same bank from opposite sides. Check the
// mesh and the analytic outlet mask independently against the model.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,scale,seedFromText} from '../src/world.js';
import {basinForSeed,localWaterLevel,riverCenter,riverHalfWidth,watershedDirection,waterlineFor,WORLD_VERSION} from '../src/inland-water.js';
import {relief} from '../src/landing.js';
import {projectMarker} from '../src/navigation.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/water-replacement';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa&edges&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,id,station,side] of [
  ['Voyager','Vale','steep',-1],['Voyager','Vale','steep',1],
  ['Aster','Reed','junction',-1],['Aster','Reed','junction',1],
  ['Survey-f82229cb90','Vale','mouth',1],['Survey-c56a77f85c','Reed','mouth',-1]
 ]){
  const seed=seedFromText(name),primary=basinForSeed(seed),b=id==='Reed'?primary:primary.secondary;
  const y=station==='steep'?-1.3*b.length:station==='junction'?b.junction:b.mouth;
  const x=riverCenter(b,y)+side*riverHalfWidth(b,y);
  const at=(u,v)=>watershedDirection(b,x+u,y+v);
  const signed=d=>waterlineFor(d,primary,relief(d,seed,primary));
  const points=[];
  let excluded=0;
  for(let dy=-100;dy<=100;dy+=10)for(let dx=-200;dx<=200;dx+=10){
   const d=at(dx,dy),line=signed(d),wet=line<0;
   // Exclude the two-metre pixel neighbourhood of a crossing.
   const safe=[-2,0,2].every(u=>[-2,0,2].every(v=>(wet?-1:1)*signed(at(dx+u,dy+v))>.05));
   if(!safe){excluded++;continue;}
   points.push({d,dx,dy,wet,level:localWaterLevel(d,primary)});
  }
  await page.evaluate(name=>{
   document.querySelector('#seed').value=name;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
   document.querySelector('#vegetation').checked=false;
  },name);
  for(const quality of ['low','high']){
   const surfaces=[],mismatches=[];
   for(const offset of [-120,160]){
    const {view,mesh,stats}=await page.evaluate(({x,y,id,quality,dirs})=>{
     document.querySelector('#quality').value=quality;
     planetProbe.watershedScene(id,y,900,x);
     planetProbe.shiftTo(0,0,900,{pitch:Math.PI/2});
     return {view:planetProbe.view(),mesh:planetProbe.terrainAt(dirs),stats:planetProbe.stats()};
    },{x:x+offset,y,id,quality,dirs:points.map(p=>p.d)});
    assert.equal(stats.worldVersion,WORLD_VERSION);
    assert.deepEqual(stats.resolution,[1920,1080]);
    const {eye:worldCamera,forward:f,right:r,up,lens}=view;
    const pixels=points.map(({d},i)=>{
     const point=scale(d,1+mesh[i].metres/RADIUS);
     return projectMarker(point,{worldCamera,f,r,up,lens},1920,1080).map(Math.floor);
    });
    for(const waves of [0,3]){
     const mask=await page.evaluate(({waves,pixels})=>{
      document.querySelector('#waves').value=String(waves);
      planetProbe.freezeAt(35);
      const gl=document.querySelector('#sky').getContext('webgl2');
      const bytes=new Uint8Array(1920*1080*4);
      gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      if(gl.getError())throw Error('Shoreline readback failed');
      return pixels.map(([x,y])=>{
       const k=4*(x+1920*(1079-y));
       return bytes[k+2]>100?true:bytes[k]>100?false:null;
      });
     },{waves,pixels});
     points.forEach(({dx,dy,wet},i)=>{
      if(mask[i]!==wet||(mesh[i].waterline<0)!==wet)
       mismatches.push({offset,waves,dx,dy,wet,pixel:mask[i],...mesh[i]});
     });
    }
    surfaces.push(mesh);
   }
   const wet=points.flatMap(({wet,level},i)=>wet?[[level,...surfaces.map(m=>m[i].metres)]]:[]);
   const max=Math.max(...wet.map(h=>Math.max(...h)-Math.min(...h)));
   results.push({name,id,station,side,quality,excluded,wet:wet.length,dry:points.length-wet.length,max,mismatches});
   console.log(name,id,station,side,quality,wet.length,points.length-wet.length,max,mismatches.length);
  }
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  assert.ok(r.wet&&r.dry&&r.max<=.05&&!r.mismatches.length,JSON.stringify({...r,mismatches:r.mismatches.slice(0,3)}));
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
