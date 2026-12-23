import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {captureCompressed,readEvidence} from './evidence/files.mjs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-prop-batch-views';await mkdir(dir,{recursive:true});
const b=await launchBrowser();
try {
 const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 const errors=[];p.on('pageerror',err=>errors.push(err.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await p.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await p.locator('html').getAttribute('data-rendered'),'true',await p.locator('#status').textContent());
 const rows=[];
 const depthViews=[
  ['surf',{altitude:2,site:'sea',pitch:.015,yaw:1.2,light:'morning'},'high',2,1,'0',3],
  ['storm-surf',{altitude:2,site:'sea',pitch:.015,yaw:1.2,light:'morning'},'high',2,1,'1',3],
  ['storm-coast',{altitude:2,site:'Coastal',pitch:.04,yaw:.63,light:'morning'},'high',1,1,'1'],
  ['storm-forest',{altitude:2,site:'Tropical forest',pitch:-.15,yaw:-1.2,light:'morning'},'high',1,1,'1'],
  ['low-forest',{altitude:2,site:'Tropical forest',pitch:-.15,yaw:-1.2,light:'morning'},'low',1,1,'1'],
  ['night',{altitude:120,site:'mountain',pitch:.02,light:'night'},'medium',1,1,'.38'],
  ['sky',{altitude:300,site:'sea',pitch:-1.45,light:'dawn'},'high',1,1,'.38'],
  ['nadir',{altitude:3250,site:'land',pitch:Math.PI/2},'ultra',1,1,'.72'],
  ...[4199,4200,4201,10100,16000,18200].map(altitude=>
   ['alt-'+altitude,{altitude,site:'mountain',pitch:.23,light:'morning'},'high',1,1,'.38'])
 ];
 for(const settings of process.env.PLANET_DEPTH==='1'?depthViews:[
 ['ground',{altitude:2,site:'Temperate forest',pitch:.05},'high',0,1],
 ['mixed',{altitude:2,site:'Temperate forest',pitch:-.19,yaw:.63,light:'morning'},'high',1,1],
 ['tropical',{altitude:2,site:'Tropical forest',pitch:-.15,yaw:-1.2,light:'morning'},'high',1,1],
 ['coast',{altitude:2,site:'Coastal',pitch:.04,yaw:.63,light:'morning'},'high',1,1],
 ['canopy',{altitude:100,site:'Temperate forest',pitch:.54,yaw:.63,light:'morning'},'high',1,1],
 ['approach',{altitude:1000,site:'Temperate forest',pitch:.94,yaw:.63,light:'morning'},'high',1,1],
 ['low',{altitude:2,site:'Temperate forest',pitch:-.19,yaw:.63,light:'morning'},'low',1,1],
 ['ultra',{altitude:2,site:'Temperate forest',pitch:-.19,yaw:.63,light:'morning'},'ultra',1,1],
 ['wind',{altitude:9,site:'Temperate forest',yaw:.63,pitch:.04},'high',4,.64],
 ['look-back',{altitude:9,site:'Temperate forest',yaw:-2.4,pitch:.02},'high',1,1],
 ['low-flight',{altitude:87,site:'Temperate forest',yaw:.85,pitch:.18},'medium',1,1],
 ['ridge',{altitude:240,site:'mountain',yaw:.47,pitch:.18},'low',4,1],
 ['orbit',{altitude:50000000,site:'space',pitch:1.57},'high',1,1]
 ]){
  const [name]=settings;
  const row=await p.evaluate(([name,pose,quality,wind,density,weather='0',waves=1])=>{
   for(const [id,value,event] of [['quality',quality,'change'],['weather',weather,'change'],['wind',wind,'input'],['waves',waves,'input'],['vegetation-density',density,'input']]){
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
   return {name,meta,view:planetProbe.view(),env:planetProbe.environment(),stats:planetProbe.stats(),ms,raw:parts.join(''),glError:g.getError()};
  },settings);
  const {raw,...meta}=row;
  assert.deepEqual(row.stats.resolution,[1920,1080]);
  console.log(name,row.stats.props,row.ms.toSorted((a,b)=>a-b)[6]);
  await captureCompressed(dir+'/'+name+'.rgba',[Buffer.from(raw,'base64')]);
  rows.push(meta);
 }
 assert.deepEqual(errors,[]);assert.ok(rows.every(x=>x.glError===0));
 await writeFile(dir+'/perf.json',JSON.stringify({browser:b.version(),rows,errors},null,2));
 const base=process.env.PLANET_BASELINE;
 if(base){
  const prior=JSON.parse(await readFile(base+'/perf.json','utf8'));
  assert.equal(prior.browser,b.version());
  assert.equal(prior.rows.length,rows.length);
  for(const [i,row] of rows.entries()){
   const old=prior.rows[i];
   for(const k of ['name','env','view'])assert.deepEqual(row[k],old[k]);
   assert.equal(row.stats.quality,old.stats.quality);
   assert.deepEqual(row.stats.resolution,old.stats.resolution);
   assert.ok(row.stats.props.triangles<=old.stats.props.triangles);
   const file='/'+row.name+'.rgba';
   assert.ok((await readEvidence(dir+file)).equals(await readEvidence(base+file)),row.name+' changed');
  }
 }
}finally{await b.close()}
