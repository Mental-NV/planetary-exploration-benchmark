// Time the real free-flight controller through a global to local descent.
// No pixel reads or video recording during the measured section.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {RADIUS,unit,dot,cross} from '../src/world.js';
const dir=process.env.PLANET_EVIDENCE??'evidence/reentry';
const glide=process.env.PLANET_GLIDE==='1';
await mkdir(dir,{recursive:true});
const errors=[],results=[],interruptions=[],browser=await launchBrowser();
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const quality of ['low','high'])for(const site of ['mountain','sea']){
  await page.keyboard.press('r');
  await page.evaluate(({site,quality})=>{
   document.querySelector('#quality').value=quality;
   document.querySelector('#weather').value='0';
   const p=planetProbe;
   p.galleryPose({site,altitude:44000,pitch:.4,yaw:1.55});
   // The original local meshes are centred well away from this descent.
   p.shiftTo(26000,-3500,44000);
  },{site,quality});
  await page.keyboard.press('p');
  await page.keyboard.down('Shift');
  await page.waitForFunction(()=>planetProbe.nav().global);
  await page.keyboard.up('Shift');
  await page.evaluate(()=>{
   const frames=window.descent=[];
   let last=performance.now();
   function observe(){
    const now=performance.now(),p=planetProbe;
    frames.push({dt:now-last,nav:p.nav(),view:p.view(),ground:p.stats().ground,terrain:p.stats().terrain});
    last=now;
    if(frames.at(-1).nav.alt>=15000)requestAnimationFrame(observe);
    else window.done=true;
   }
   window.done=false;requestAnimationFrame(observe);
  });
  if(glide)await page.keyboard.down('ArrowUp');
  await page.keyboard.down('Control');
  await page.waitForFunction(()=>window.done,null,{timeout:16000});
  await page.keyboard.up('Control');
  if(glide)await page.keyboard.up('ArrowUp');
  const {frames,stats,error}=await page.evaluate(()=>({frames:window.descent,stats:planetProbe.stats(),
   error:document.querySelector('#sky').getContext('webgl2').getError()}));
  const index=frames.findIndex(f=>!f.nav.global);
  assert.ok(index>1&&index<frames.length-2);
  const maxGap=Math.max(...frames.map(f=>f.dt)),nearGap=Math.max(...frames.slice(index-1,index+3).map(f=>f.dt));
  const direction=unit(frames[0].view.eye),heights=frames.map(f=>(Math.hypot(...f.view.eye)-1)*RADIUS);
  const normal=unit(cross(direction,frames[0].view.forward));
  const miss=glide?Math.max(...frames.slice(0,index+1).map(f=>RADIUS*Math.abs(dot(f.view.eye,normal)))):
   Math.max(...frames.map(f=>RADIUS*Math.hypot(...unit(f.view.eye).map((v,i)=>v-direction[i]))));
  const entry=frames[index],build=entry.terrain.lastBuild;
  const offset=Math.hypot(entry.nav.x,entry.nav.y);
  console.log(quality,site,frames.length,index,maxGap,nearGap,miss,offset,build);
  results.push({quality,site,glide,frames,index,maxGap,nearGap,miss,offset,stats,error});
  assert.equal(error,0);assert.deepEqual(stats.resolution,[1920,1080]);assert.equal(stats.quality,quality);
  assert.ok(miss<.01);
  const end=glide?index+1:frames.length;
  assert.ok(heights.slice(0,end).every((z,i)=>!i||z<=heights[i-1]+.01));
  if(glide)assert.ok(RADIUS*Math.hypot(...unit(entry.view.eye).map((v,i)=>v-direction[i]))>15000);
  assert.ok(entry.nav.alt<18000&&entry.nav.alt>16500);
  assert.ok(frames.at(-1).ground.rings>0);
  if(!process.env.PLANET_RECORD){
   assert.ok(frames.slice(0,index).some(f=>f.terrain.workerBusy));
   assert.equal(build?.tier,quality);
   assert.ok(!entry.terrain.pending&&!entry.terrain.workerBusy);
   assert.ok(entry.terrain.bytes>0);
  }
 }
 if(!glide&&!process.env.PLANET_RECORD){
  // Hold worker requests so each input lands in the middle of generation.
  await page.clock.install();
  await page.addInitScript(()=>{
   const Native=window.Worker,jobs=window.jobs={posted:0,terminated:0};
   window.Worker=class extends Native{
    postMessage(){jobs.posted++;}
    terminate(){jobs.terminated++;super.terminate();}
   };
  });
  await page.reload();
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
  const capture=()=>page.evaluate(()=>({nav:planetProbe.nav(),terrain:planetProbe.stats().terrain,
   jobs:window.jobs,eye:planetProbe.view().eye,label:document.querySelector('#telemetry').textContent,
   error:document.querySelector('#sky').getContext('webgl2').getError()}));
  for(const action of ['o','r','ArrowUp','late','quality','redirect']){
   await page.keyboard.press('r');
   await page.evaluate(()=>{
    document.querySelector('#quality').value='low';
    planetProbe.galleryPose({site:'sea',altitude:44000,pitch:.4,yaw:1.55});
    planetProbe.shiftTo(26000,-3500,44000);
   });
   await page.keyboard.press('p');
   await page.keyboard.down('Shift');await page.clock.fastForward(50);await page.keyboard.up('Shift');
   await page.keyboard.down('Control');await page.clock.fastForward(50);await page.keyboard.up('Control');
   const prior=await capture();
   assert.ok(prior.nav.global&&prior.terrain.pending&&prior.terrain.workerBusy);
   if(action==='quality'||action==='redirect'){
    if(action==='quality')await page.evaluate(()=>document.querySelector('#quality').value='medium');
    else await page.keyboard.down('ArrowUp');
    await page.keyboard.down('Control');await page.clock.fastForward(300);await page.keyboard.up('Control');
    if(action==='redirect')await page.keyboard.up('ArrowUp');
    const changed=await capture();
    assert.ok(changed.terrain.pending&&changed.terrain.workerBusy);
    assert.equal(changed.jobs.posted,prior.jobs.posted+1);
    assert.equal(changed.jobs.terminated,prior.jobs.terminated+1);
    await page.keyboard.press('o');
   }else if(action==='late'){
    await page.evaluate(()=>planetProbe.manualAt(17990));
    await page.keyboard.down('Control');await page.clock.fastForward(50);await page.keyboard.up('Control');
   }else{
    await page.keyboard.down(action);await page.clock.fastForward(50);await page.keyboard.up(action);
   }
   const after=await capture();
   interruptions.push({action,prior,after});
   assert.equal(after.jobs.posted,after.jobs.terminated);
   assert.ok(!after.terrain.pending&&!after.terrain.workerBusy);
   assert.equal(after.error,0);
   if(action==='late'){
    assert.ok(!after.nav.global&&after.terrain.bytes>0);
    assert.ok(Math.abs((Math.hypot(...after.eye)-1)*RADIUS-17990*(1-.05*.28))<.01);
    assert.ok(RADIUS*Math.hypot(...unit(after.eye).map((v,i)=>v-unit(prior.eye)[i]))<.01);
   }else{
    assert.equal(after.terrain.bytes,0);
    if(action==='ArrowUp')assert.ok(after.nav.global);
    else assert.match(after.label,/^ORBIT/);
   }
   console.log(action,after.label,after.jobs);
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({results,interruptions,errors,browser:browser.version()},null,2));
 await browser.close();
}
