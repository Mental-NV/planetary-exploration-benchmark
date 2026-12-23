// Sample the unmodified orbital image at points classified by the CPU
// terrain. Keep the actual first frame separate from fixed-time pairs.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {orbitalPick} from '../src/navigation.js';
import {dot,unit,scale,add,seedFromText,elevation,surfaceHeat} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/orbit-light';
const port=process.env.PLANET_PORT??4173;
const width=1920,height=1080,seed=seedFromText('Aster');
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
function metrics({view,env,samples}){
 const {eye,forward,right,up,lens}=view;
 const groups={land:[],ocean:[],glint:[],dark:[],ice:[]};
 let i=0;
 for(let y=222;y<860;y+=4)for(let x=642;x<1280;x+=4){
  const rgb=samples.slice(i,i+3);i+=3;
  const q=orbitalPick(eye,forward,right,up,lens,x+.5,y+.5,width,height);
  if(!q)continue;
  const v=unit(add(eye,scale(q,-1))),light=dot(q,env.sun);
  if(dot(v,q)<.2)continue;
  if(light<-.17)groups.dark.push(rgb);
  if(light<.28||dot(v,q)<.5)continue;
  const h=elevation(q,seed);
  if(h>300){
   if(surfaceHeat(q,h)>.32)groups.land.push(rgb);
   if(surfaceHeat(q,h)<.1)groups.ice.push(rgb);
  }
  if(h< -1200){
   const bisector=unit(add(v,env.sun)),facing=dot(q,bisector);
   if(facing>.999)groups.glint.push(rgb);
   if(facing<.975)groups.ocean.push(rgb);
  }
 }
 const medians={};
 for(const [name,group] of Object.entries(groups)){
  assert.ok(group.length>5,name+' too few samples '+group.length);
  const median=[0,1,2].map(j=>group.map(rgb=>rgb[j]).sort((a,b)=>a-b)[Math.floor(group.length/2)]);
  medians[name]={count:group.length,median};
 }
 const separation=Math.hypot(...medians.land.median.map((v,i)=>v-medians.ocean.median[i]));
 return {medians,separation};
}
try{
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 const startup=await page.evaluate(()=>{
  const p=planetProbe,view=p.view(),hud=['aside','header'].map(name=>document.querySelector(name).getBoundingClientRect().toJSON());
  const radius=innerHeight/(view.lens*Math.sqrt(view.eye.reduce((s,x)=>s+x*x,0)-1));
  return {view,env:p.environment(),hud,radius,stats:p.stats()};
 });
 assert.ok(startup.radius>250&&startup.radius<330);
 assert.ok(startup.hud.every(r=>r.width>0&&r.right<width/2-startup.radius));
 assert.equal(startup.env.weatherAmount,.38);
 await page.screenshot({path:dir+'/startup.png'});
 await page.keyboard.press('h');
 for(const [name,weather] of [['partly','.38'],['clear','0'],['overcast','.72'],['storm','1']]){
  const {png,samples,...frame}=await page.evaluate(weather=>{
   const p=planetProbe,c=document.querySelector('#sky'),gl=c.getContext('webgl2');
   document.querySelector('#weather').value=weather;
   const times=[],pixel=new Uint8Array(4);
   for(let i=0;i<8;i++){
    const start=performance.now();p.freezeAt(35);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    if(i)times.push(performance.now()-start);
   }
   const data=new Uint8Array(640*640*4),samples=[];
   gl.readPixels(640,220,640,640,gl.RGBA,gl.UNSIGNED_BYTE,data);
   for(let y=637;y>=0;y-=4)for(let x=2;x<640;x+=4){
    const k=4*(640*y+x);samples.push(data[k],data[k+1],data[k+2]);
   }
   return {view:p.view(),env:p.environment(),stats:p.stats(),samples,times,error:gl.getError(),
    png:c.toDataURL('image/png').split(',')[1]};
  },weather);
  assert.deepEqual(frame.view,startup.view);
  assert.equal(frame.env.seconds,35);assert.equal(frame.env.weatherAmount,Number(weather));
  assert.equal(frame.stats.quality,'high');assert.deepEqual(frame.stats.resolution,[width,height]);
  assert.equal(frame.error,0);
  const {medians,separation}=metrics({...frame,samples});
  const ms=frame.times.toSorted((a,b)=>a-b)[3];
  console.log(name,ms.toFixed(1),separation.toFixed(1),Object.values(medians).map(v=>v.median.join('/')).join(' '));
  results.push({name,ms,medians,separation,...frame});
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
 }
 // The centre ray stays over the same deep sea as the camera passes
 // through the upper atmosphere. No clouds or moving waves here.
 const profile=await page.evaluate(()=>{
  const gl=document.querySelector('#sky').getContext('webgl2');
  document.querySelector('#weather').value='0';
  document.querySelector('#waves').value='0';
  const values=[],data=new Uint8Array(8*8*4);
  for(let altitude=140000;altitude>=18000;altitude-=2000){
   planetProbe.galleryPose({site:'space',altitude,pitch:Math.PI/2});
   gl.readPixels(956,536,8,8,gl.RGBA,gl.UNSIGNED_BYTE,data);
   const mean=[0,0,0];
   for(let i=0;i<data.length;i+=4)for(let k=0;k<3;k++)mean[k]+=data[i+k]/64;
   values.push({altitude,mean});
  }
  document.querySelector('#waves').value='1';
  return values;
 });
 const ranges=[0,1,2].map(k=>{
  const channel=profile.map(p=>p.mean[k]);
  return Math.max(...channel)-Math.min(...channel);
 });
 console.log('Clear nadir channel ranges',ranges);
 assert.ok(Math.max(...ranges)<=5,'unexpected brightness shift in the upper atmosphere');
 if(process.env.PLANET_CLIPS==='1'){
  await mkdir(dir+'/flight',{recursive:true});
  const frames=[];
  for(let i=0;i<96;i++){
   const height=50e6*Math.pow(19e3/50e6,Math.min(i,95-i)/47);
   const png=await page.evaluate(altitude=>{
    const canvas=document.querySelector('#sky');
    document.querySelector('#weather').value='.38';
    planetProbe.galleryPose({site:'space',altitude,pitch:Math.PI/2});
    if(canvas.getContext('webgl2').getError())throw Error('orbital frame failed');
    return canvas.toDataURL('image/png').split(',')[1];
   },height);
   if(i<48)frames.push(png);
   else assert.ok(png===frames[95-i],'reversed frame '+i);
   await writeFile(dir+'/flight/'+i+'.png',Buffer.from(png,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/results.json',JSON.stringify({startup,browser:browser.version(),errors,results,profile,ranges},null,2));
 if(process.env.PLANET_COMPARE){
  const base=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  for(const [i,row] of results.entries()){
   const control=base.results[i];
   assert.deepEqual(row.env,control.env);assert.deepEqual(row.view,control.view);
   assert.equal(row.stats.worldVersion,control.stats.worldVersion);
   if(i<2){
    assert.ok(row.separation>control.separation);
    assert.ok(row.medians.glint.median[0]>row.medians.ocean.median[0]+30);
   }
  }
 }
}finally{await browser.close();}
