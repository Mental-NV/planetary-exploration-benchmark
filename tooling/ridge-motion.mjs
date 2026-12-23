import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {sites} from './ridge-sites.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/ridges';
const quality=process.env.PLANET_QUALITY??'high';
const clips=process.env.PLANET_CLIPS==='1';
await mkdir(dir+'/flight',{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
const [seed,site]=sites.find(([name])=>name==='Survey-f82229cb90');
const url='http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1';
// Test the production composite through the angular and material transitions.
function frame({alt,mask,snapshot}){
 const g=document.querySelector('#sky').getContext('webgl2');
 const w=g.drawingBufferWidth,h=g.drawingBufferHeight;
 const pixels=new Uint8Array(4*w*h);
 const start=performance.now();
 const state=planetProbe.horizonScene(alt,'normal','survey');
 g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
 const time=performance.now()-start;
 const result={alt,time,state,mask,pose:planetProbe.view(),env:planetProbe.environment(),error:g.getError()};
 if(mask){
  result.top=[];result.holes=0;
  for(let x=0;x<w;x++){
   let top=0,holes=0;
   for(let y=0;y<h;y++){
    const j=4*(y*w+x);
    if(pixels[j]>100||pixels[j+2]>100){holes+=y-top;top=y+1;}
   }
   result.top.push(top);
   result.holes+=holes;
  }
 }else{
  if(window.lastPixels){
   let sum=0,peak=0;
   for(let i=0;i<pixels.length;i+=4){
    const v=Math.abs(window.lastPixels[i+1]-pixels[i+1]);
    peak=Math.max(peak,v);sum+=v;
   }
   result.mean=sum/(w*h);result.peak=peak;
  }
  window.lastPixels=pixels;
  if(snapshot)result.png=g.canvas.toDataURL('image/png').split(',')[1];
 }
 return result;
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const limits=[18000,16000,4200].flatMap(h=>[h+.01,h-.01]);
 const path=Array.from({length:97},(_,i)=>19000-15000*Math.min(i,96-i)/48);
 for(const mask of [true,false]){
  await page.goto(url+(mask?'&edges':''));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  await page.keyboard.press('h');
  const stats=await page.evaluate(({site,seed,quality})=>{
   document.querySelector('#quality').value=quality;
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
   document.querySelector('#vegetation').checked=false;
   planetProbe.galleryPose({site,altitude:19000,pitch:.21,yaw:Math.PI});
   return planetProbe.stats();
  },{site,seed,quality});
  assert.deepEqual(stats.resolution,[1920,1080]);assert.equal(stats.quality,quality);
  const rows=[];
  let first;
  for(const [index,alt] of [...limits,...path].entries()){
   const i=index-limits.length;
   const {png,...r}=await page.evaluate(frame,{alt,mask,snapshot:!mask&&i>=0&&(clips||i%8===0)});
   const prev=rows.at(-1);
   if(mask&&prev)r.shift=Math.max(...r.top.map((v,k)=>Math.abs(v-prev.top[k])));
   if(!mask){
    assert.deepEqual(r.pose,results[index].pose);
    assert.deepEqual(r.env,results[index].env);
   }
   results.push(r);rows.push(r);
   assert.equal(r.error,0);
   if(png){
    if(i===0)first=png;
    if(i===96)assert.ok(first===png,'rewind');
    else await writeFile(dir+'/flight/'+i+'.png',Buffer.from(png,'base64'));
   }
   if(mask){
    assert.ok(r.top.every(y=>y>0&&y<1080));
    assert.equal(r.holes,0);
    if(i>48)assert.deepEqual(r.top,rows[limits.length+96-i].top);
   }
  }
  const moving=rows.slice(limits.length+1),times=moving.map(r=>r.time).sort((a,b)=>a-b);
  const checks=rows.slice(0,limits.length).filter((_,i)=>i%2);
  console.log({mask,median:times[48],limits:checks.map(r=>r.shift??[r.mean,r.peak]),
   maximum:Math.max(...moving.map(r=>r.shift??r.mean))});
 }
 assert.deepEqual(errors,[]);
 for(const [index,r] of results.entries()){
  const i=index%(limits.length+path.length);
  if(i>=limits.length||i%2===0)continue;
  assert.ok(r.mask?r.shift<=2:r.mean<.1,JSON.stringify({alt:r.alt,mean:r.mean,shift:r.shift}));
 }
}finally{
 await writeFile(dir+'/motion.json',JSON.stringify({seed,site,quality,browser:browser.version(),results,errors}));
 await browser.close();
}
