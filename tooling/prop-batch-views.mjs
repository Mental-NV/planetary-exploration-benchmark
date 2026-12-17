import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-prop-batch-views';await mkdir(dir,{recursive:true});
const b=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const p=await b.newPage({viewport:{width:520,height:340}});
 const errors=[];p.on('pageerror',err=>errors.push(err.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto('http://127.0.0.1:4173/?qa');await p.waitForFunction(()=>window.planetProbe);
 const rows=[];
 for(const settings of [
 ['ground',{altitude:2,site:'Temperate forest',pitch:.05},'high',0,1],
 ['wind',{altitude:9,site:'Temperate forest',yaw:.63,pitch:.04},'high',4,.64],
 ['look-back',{altitude:9,site:'Temperate forest',yaw:-2.4,pitch:.02},'high',1,1],
 ['low-flight',{altitude:87,site:'Temperate forest',yaw:.85,pitch:.18},'medium',1,1],
 ['ridge',{altitude:240,site:'mountain',yaw:.47,pitch:.18},'low',4,1],
 ['orbit',{altitude:50000000,site:'space',pitch:1.57},'high',1,1]
 ]){
  const [name]=settings;
  const row=await p.evaluate(([name,pose,quality,wind,density])=>{
   for(const [id,value,event] of [['quality',quality,'change'],['weather','0','change'],['wind',wind,'input'],['vegetation-density',density,'input']]){
    const el=document.getElementById(id);el.value=String(value);el.dispatchEvent(new Event(event,{bubbles:true}));
   }
   const meta=window.planetProbe.galleryPose(pose);
   const canvas=document.querySelector('canvas'),g=canvas.getContext('webgl2');
   const one=new Uint8Array(4),whole=new Uint8Array(canvas.width*canvas.height*4);
   const read=()=>g.readPixels(7,7,1,1,g.RGBA,g.UNSIGNED_BYTE,one);
   for(let i=0;i<3;i++){window.planetProbe.redraw();read();}
   const ms=[];
   for(let i=0;i<12;i++){const t=performance.now();window.planetProbe.redraw();read();ms.push(performance.now()-t);}
   g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,whole);
   const parts=[];for(let i=0;i<whole.length;i+=24576)parts.push(btoa(String.fromCharCode(...whole.subarray(i,i+24576))));
   return {name,meta,stats:window.planetProbe.stats(),ms,raw:parts.join(''),glError:g.getError()};
  },settings);
  const {raw,...meta}=row;
  await writeFile(dir+'/'+name+'.rgba',Buffer.from(raw,'base64'));
  rows.push(meta);
 }
 assert.deepEqual(errors,[]);assert.ok(rows.every(x=>x.glError===0));
 await writeFile(dir+'/perf.json',JSON.stringify({rows,errors},null,2));
}finally{await b.close()}
