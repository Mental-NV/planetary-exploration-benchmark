import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {sites} from './ridge-sites.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/ridges';
const quality=process.env.PLANET_QUALITY??'high';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
function measure({alt,phase}){
 const g=document.querySelector('#sky').getContext('webgl2');
 const {drawingBufferWidth:w,drawingBufferHeight:h}=g,p=planetProbe;
 const pixels=new Uint8Array(4*w*h);
 function isolate(mode){
  p.horizonScene(alt,mode,phase);
  g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
  const top=[];
  let holes=0;
  for(let x=0;x<w;x++){
   let y=0;
   const solid=y=>pixels[4*(y*w+x)]>100||pixels[4*(y*w+x)+2]>100;
   while(y<h&&solid(y))y++;
   top.push(y);
   for(y++;y<h;y++)if(solid(y))holes++;
  }
  return {top,holes,pose:p.view(),env:p.environment()};
 }
 const far=isolate('far'),near=isolate('near');
 const delta=near.top.map((v,i)=>v-far.top[i]);
 const absolute=delta.map(Math.abs).sort((a,b)=>a-b);
 return {alt,phase,far,near,width:w,height:h,error:g.getError(),
  quality:p.stats().quality,p95:absolute[Math.ceil(.95*w)-1],max:absolute.at(-1),
  minSigned:Math.min(...delta),maxSigned:Math.max(...delta)};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1&edges');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 await page.evaluate(q=>{
  document.querySelector('#quality').value=q;
  for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
  document.querySelector('#vegetation').checked=false;
 },quality);
 for(const [seed,site] of sites){
  await page.evaluate(({seed,site})=>{
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   planetProbe.galleryPose({site,altitude:15500,pitch:.21,yaw:Math.PI});
  },{seed,site});
  for(const phase of ['descent','ascent','survey']){
   const rows=[];
   for(const alt of [15500,10000,4500]){
    const r=await page.evaluate(measure,{alt,phase});
    results.push({seed,...r});rows.push([r.minSigned,r.maxSigned,r.p95,r.near.holes]);
    assert.deepEqual(r.far.pose,r.near.pose);
    assert.deepEqual(r.far.env,r.near.env);
    assert.equal(r.error,0);
    assert.deepEqual([r.width,r.height,r.quality],[1920,1080,quality]);
   }
   console.log(seed,phase,JSON.stringify(rows));
  }
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  const id=[r.seed,r.phase,r.alt].join(' ');
  for(const layer of [r.near,r.far]){
   assert.ok(layer.top.every(y=>y>0&&y<r.height),'missing horizon '+id);
   assert.equal(layer.holes,0,'broken horizon '+id);
  }
  assert.ok(r.max<=2,id+' shifted by '+r.max+' px');
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,errors}));
 await browser.close();
}
