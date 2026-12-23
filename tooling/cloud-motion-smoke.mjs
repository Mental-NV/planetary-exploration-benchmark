import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/cloud-motion';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[],passages=[];
async function inspect({site,altitude,pitch,yaw,weather}){
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 document.querySelector('#waves').value='0';
 document.querySelector('#vegetation').checked=false;
 const wind=document.querySelector('#wind'),mode=document.querySelector('#weather');
 mode.value=weather;
 const pose=p.galleryPose({site,altitude,pitch,yaw,light:'morning'});
 const frame=(time,speed,roll=0)=>{
  wind.value=speed;
  p.shiftTo(0,0,altitude,{pitch,yaw,roll});
  p.freezeAt(time);
  const bytes=new Uint8Array(4*720*720);
  gl.readPixels(600,180,720,720,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return bytes;
 };
 const diff=(a,b,rotate=false)=>{
  let sum=0,peak=0;
  for(let i=0;i<720*720;i++){
   const j=rotate?(719-i%720)*720+Math.floor(i/720):i;
   for(let c=0;c<3;c++){
    const d=Math.abs(a[i*4+c]-b[j*4+c]);
    peak=Math.max(peak,d);sum+=d*d;
   }
  }
  return {rms:Math.sqrt(sum/(720*720*3)),peak};
 };
 const start=frame(35,1);
 // The entire wind displacement depends on the product of speed and time.
 const rotated=frame(35,1,Math.PI/2),turned=diff(start,rotated,true);
 const moved=frame(95,1),speed=frame(47.5,2);
 const stopped=diff(frame(35,0),frame(95,0)),rewound=diff(start,frame(35,1));
 return {pose,weather,turned,wind:diff(start,moved),equalTravel:diff(moved,speed),stopped,rewound,
  error:gl.getError(),stats:p.stats(),environment:p.environment()};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,site,altitude,pitch,yaw] of [
  ['land','Temperate forest',850,Math.PI/2,0],
  ['water','sea',700,1.10,Math.PI],
  ['sky','sea',500,-1.16,Math.PI]
 ])for(const weather of ['0','.38','.72','1']){
  const row=await page.evaluate(inspect,{site,altitude,pitch,yaw,weather});
  results.push({name,...row});
  assert.equal(row.error,0);assert.equal(row.stats.quality,'high');
  assert.deepEqual(row.stats.resolution,[1920,1080]);
  assert.equal(row.environment.weatherAmount,Number(weather));
  console.log(name,weather,'roll',row.turned.rms,'wind',row.wind.rms,'equal',row.equalTravel.peak,'stop',row.stopped.peak,'rewind',row.rewound.peak);
  await page.screenshot({path:dir+'/'+name+'-'+weather+'.png'});
 }
 if(process.env.PLANET_CLIPS==='1')for(const [name,weather] of [
  ['clear','0'],['partly','.38'],['overcast','.72'],['storm','1']
 ]){
  await mkdir(dir+'/'+name,{recursive:true});
  const pose=await page.evaluate(weather=>{
   document.querySelector('#weather').value=weather;
   return planetProbe.galleryPose({site:'sea',eastOffset:2100,altitude:8200,pitch:.22,yaw:Math.PI});
  },weather);
  const frames=[];
  passages.push({name,weather,pose,frames});
  let first;
  for(let i=0;i<96;i++){
   const {png,...frame}=await page.evaluate(({i,weather})=>{
    const canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
    const h=4450+3750*Math.cos(2*Math.PI*i/95);
    planetProbe.shiftTo(0,0,h);
    return {png:canvas.toDataURL('image/png').split(',')[1],h,view:planetProbe.view(),
     cloud:weather==='0'?null:planetProbe.cloudCenter(),error:gl.getError()};
   },{i,weather});
   frames.push(frame);
   assert.equal(frame.error,0);
   if(i===0)first=png;
   if(i===95)assert.ok(first===png,name+' passage must rewind exactly');
   await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(png,'base64'));
  }
  console.log(name,frames.length,'frames');
 }
 assert.deepEqual(errors,[]);
 for(const {name,weather,wind,turned,equalTravel,stopped,rewound} of results){
  const label=name+' '+weather;
  assert.equal(equalTravel.peak,0,label+' equal wind distance');
  assert.equal(stopped.peak,0,label+' calm');
  assert.equal(rewound.peak,0,label+' rewind');
  assert.ok(turned.rms<(name==='sky'?1:.1),label+' roll');
  if(weather==='0')assert.equal(wind.peak,0,label+' clear');
  else assert.ok(wind.rms>turned.rms,label+' wind should exceed the roll residual');
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,passages,errors},null,2));
 await browser.close();
}
