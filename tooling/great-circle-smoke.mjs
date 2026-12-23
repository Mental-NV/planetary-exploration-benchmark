import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,cross,dot,unit,add,scale} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/great-circle';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],circuits=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto('http://127.0.0.1:4173/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('h');
 const capture=()=>page.evaluate(()=>({view:planetProbe.view(),nav:planetProbe.nav(),
  error:document.querySelector('#sky').getContext('webgl2').getError()}));
 const axes=['forward','right','up'];
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const [name,site,yaw] of [
  ['northbound',[1,0,0],-Math.PI/4],['southbound',[1,0,0],3*Math.PI/4],
  ['eastbound',[1,0,0],Math.PI/4],['westbound',[1,0,0],-3*Math.PI/4],
  ['north pole',[0,1,0],.25],['south pole',[0,-1,0],.25]
 ]){
  await page.keyboard.press('r');
  await page.evaluate(({site,yaw})=>{
   document.querySelector('#weather').value='0';
   planetProbe.galleryPose({site,altitude:23000,pitch:.4,yaw});
  },{site,yaw});
  await page.keyboard.press('p');
  const local=await capture();
  await page.keyboard.down('Space');
  await page.clock.fastForward(50);
  await page.keyboard.up('Space');
  const global=await capture();
  assert.ok(!local.nav.global&&global.nav.global);
  await page.evaluate(()=>planetProbe.manualAt(18000));
  const returning=await capture();
  await page.keyboard.down('Control');
  await page.clock.fastForward(50);
  await page.keyboard.up('Control');
  const reentry=await capture();
  assert.ok(returning.nav.global&&!reentry.nav.global);
  const handoffs=[];
  for(const [a,b,sign] of [[local,global,1],[returning,reentry,-1]]){
   // The datum changes at the boundary. Predict just the commanded
   // radial displacement for this 50 ms tick from its starting altitude.
   const predicted=add(a.view.eye,scale(unit(a.view.eye),sign*.05*.28*a.nav.alt/RADIUS));
   handoffs.push({eye:distance(predicted,b.view.eye)*RADIUS,
    axis:Math.max(...axes.map(k=>distance(a.view[k],b.view[k])))});
   assert.equal(a.view.lens,b.view.lens);
  }
  await page.evaluate(()=>planetProbe.manualAt(800000));
  await page.keyboard.down('Shift');
  await page.clock.fastForward(50);
  await page.mouse.wheel(0,-1500);
  await page.waitForFunction(()=>planetProbe.nav().speedScale===6,null,{polling:10});
  const start=await capture(),frames=[];
  const radial=unit(start.view.eye);
  // W+D on this bank-free camera. Remove the downward pitch before adding right.
  const forward=unit(cross(radial,start.view.right)),travel=unit(add(forward,start.view.right));
  const plane=unit(cross(radial,travel));
  await page.keyboard.down('w');await page.keyboard.down('d');
  let arc=0,maxMiss=0,maxAxis=0,prior=radial;
  for(let i=0;i<306;i++){
   await page.clock.fastForward(50);
   const {view,nav,error}=await capture(),d=unit(view.eye);
   assert.ok(nav.global&&error===0);
   const step=Math.atan2(dot(cross(prior,d),plane),dot(prior,d));
   assert.ok(step>0&&step<.022);
   arc+=step;prior=d;
   const miss=Math.abs(dot(plane,d))*RADIUS;
   const axis=Math.max(...axes.map(k=>{
    const v=start.view[k];
    const expected=add(scale(plane,dot(plane,v)),add(scale(d,dot(radial,v)),scale(cross(plane,d),dot(travel,v))));
    return distance(view[k],expected);
   }));
   frames.push({view,geo:nav.geo,arc,miss,axis});
   maxMiss=Math.max(maxMiss,miss);maxAxis=Math.max(maxAxis,axis);
  }
  for(const key of ['w','d','Shift'])await page.keyboard.up(key);
  const stats=await page.evaluate(()=>planetProbe.stats());
  assert.deepEqual(stats.resolution,[1920,1080]);assert.equal(stats.quality,'high');
  circuits.push({name,local,global,returning,reentry,handoffs,start,frames,maxMiss,maxAxis,arc,stats});
  console.log(name,arc.toFixed(3),maxMiss,maxAxis,handoffs.map(v=>v.eye));
 }
 assert.deepEqual(errors,[]);
 for(const c of circuits){
  assert.ok(c.arc>2*Math.PI&&c.maxMiss<.01&&c.maxAxis<1e-8,c.name);
  for(const h of c.handoffs)assert.ok(h.eye<.01&&h.axis<1e-8,c.name);
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),circuits,errors},null,2));
 await browser.close();
}
