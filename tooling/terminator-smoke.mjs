// Fly a great circle towards a fixed sun and reverse along it. Keep the
// heading so the same solar disc sets in the forward view on the return.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {dot,cross,unit,add,scale,RADIUS} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {sunAtHour} from '../src/tour.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/terminator';
const clips=process.env.PLANET_CLIPS==='1';
const browser=await launchBrowser(),errors=[],runs=[];
await mkdir(dir,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('h');
 const sun=sunAtHour(12),terminator=unit(cross([0,1,0],sun));
 const site=unit(add(terminator,scale(sun,-.175))),basis=landingFrame(site);
 const yaw=Math.atan2(dot(sun,basis.east),dot(sun,basis.north));
 for(const [name,weather] of [['clear','0'],['storm','1']]){
  if(clips)await mkdir(dir+'/'+name,{recursive:true});
  await page.keyboard.press('r');
  await page.evaluate(({site,yaw,weather})=>{
   document.querySelector('#weather').value=weather;
   document.querySelector('#adapt').checked=true;
   planetProbe.galleryPose({site,altitude:36000,pitch:.055,yaw});
   const solar=document.querySelector('#solar');
   solar.value=12;solar.dispatchEvent(new Event('input'));
  },{site,yaw,weather});
  await page.keyboard.press('p');
  await page.keyboard.down('Shift');
  await page.clock.fastForward(50);
  await page.mouse.wheel(0,-1500);
  await page.waitForFunction(()=>planetProbe.nav().speedScale===6,null,{polling:10});
  for(let i=0;i<96;i++)await page.clock.fastForward(50);
  const frames=[],stats=await page.evaluate(()=>planetProbe.stats());
  runs.push({name,frames,stats});
  assert.deepEqual(stats.resolution,[1920,1080]);assert.equal(stats.quality,'high');
  const half=336;
  for(let step=0;step<2*half;step++){
   if(step===0)await page.keyboard.down('w');
   if(step===half){await page.keyboard.up('w');await page.keyboard.down('s');}
   await page.clock.fastForward(50);
   const {png,...r}=await page.evaluate(save=>{
    const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
    p.redraw();
    const rgb=new Uint8Array(720*720*4);
    gl.readPixels(600,180,720,720,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
    let sum=0,white=0,hot=0;
    for(let i=0;i<rgb.length;i+=4){
     const y=(rgb[i]*.2126+rgb[i+1]*.7152+rgb[i+2]*.0722);
     sum+=y;
     if(y>=250)white++;
     if(y>=220)hot++;
    }
    return {view:p.view(),nav:p.nav(),env:p.environment(),error:gl.getError(),mean:sum/(720*720),white,hot,
     png:save?canvas.toDataURL().split(',')[1]:null};
   },clips&&step%4===0);
   const elevation=Math.asin(dot(unit(r.view.eye),r.env.sun)),height=(Math.hypot(...r.view.eye)-1)*RADIUS;
   const limb=elevation+Math.acos(RADIUS/(RADIUS+height));
   const last=frames.at(-1),delta=last?Math.abs(r.mean-last.mean):0;
   const gainStep=last?Math.abs(r.env.exposure-last.env.exposure):0;
   frames.push({step,elevation,height,limb,delta,gainStep,...r});
   assert.ok(r.nav.global);assert.equal(r.error,0);assert.equal(r.env.weatherAmount,Number(weather));
   assert.equal(r.env.solarHours,12);
   if(last)assert.ok(Math.abs(r.env.seconds-last.env.seconds-.05)<1e-8);
   if(!process.env.PLANET_RECORD)assert.ok(Math.abs(height-frames[0].height)<.01,'global height drift');
   if(limb<-.006)assert.equal(r.white,0,'bright patch with sun below the limb');
   if(png)await writeFile(dir+'/'+name+'/'+step/4+'.png',Buffer.from(png,'base64'));
  }
  await page.keyboard.up('s');await page.keyboard.up('Shift');
  const peak=k=>frames.reduce((a,b)=>a[k]>b[k]?a:b);
  const show=k=>[peak(k).step,peak(k)[k]];
  console.log(name,'gain',show('gainStep'),'brightness',show('delta'),'white',show('white'),
   [frames[0],frames[half],frames.at(-1)].map(f=>[f.elevation,f.env.exposure,f.mean]));
  assert.ok(frames[0].limb<0&&frames[half].elevation>.12&&frames.at(-1).limb<0);
  assert.ok(frames[0].env.exposure-frames[half].env.exposure>.35);
  assert.ok(frames.at(-1).env.exposure-frames[half].env.exposure>.35);
  assert.ok(peak('white').white>0&&peak('white').white<250,'small solar highlight');
  assert.ok(peak('delta').delta<3&&peak('gainStep').gainStep<.005,'continuous exposure');
  for(const field of ['limb','elevation']){
   const crossings=frames.filter((f,i)=>i&&f[field]*frames[i-1][field]<0);
   assert.equal(crossings.length,2,field);
   assert.ok(crossings[0].step<half&&crossings[1].step>half);
  }
 }
 assert.deepEqual(runs[0].frames.map(f=>f.view),runs[1].frames.map(f=>f.view));
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),runs,errors},null,2));
 await browser.close();
}
