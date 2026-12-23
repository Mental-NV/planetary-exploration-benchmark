import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {fromGeo} from '../src/world.js';
import {WORLD_VERSION} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/dry',quality=process.env.PLANET_QUALITY??'high';
const site=fromGeo(-3.5*Math.PI/180,104.5*Math.PI/180);
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.locator('#seed').fill('Aster');await page.locator('#regenerate').click();
 await page.locator('summary').first().click();
 await page.locator('#quality').selectOption(quality);
 await page.locator('summary').first().click();
 await page.keyboard.press('h');
 for(const [name,northOffset,altitude,yaw,pitch,datum] of [
  ['regional',0,10000,1.3,1.38,11600],['plateau',-3100,1000,.56,.45,2740],
  ['gorge',-900,1000,1.86,.42,2290],['wall',-1490,100,2.77,-.15],
  ['apron',-1510,2,2.7,.08],['dunes',-260,100,.87,.27],
  ['crest',80,2,.07,.08],['sand',-40,2,.85,.85]
 ]){
  const view={site,northOffset,altitude,yaw,pitch,light:'morning'};
  const state=await page.evaluate(({view,datum})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#weather').value='0';
   const pose=p.galleryPose(view);
   if(datum)p.shiftTo(0,0,view.altitude+datum-pose.worldAltitude);
   const times=[];
   for(let i=0;i<7;i++){
    const t=performance.now();p.redraw();
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));times.push(performance.now()-t);
   }
   return {times,stats:p.stats(),view:p.view(),env:p.environment(),clearance:p.eyeClearance(),
    instances:p.propInstances(80),telemetry:document.querySelector('#telemetry').textContent,error:gl.getError()};
  },{view,datum});
  samples.push({name,config:view,datum,...state});
  assert.equal(state.error,0);assert.equal(state.stats.worldVersion,process.env.PLANET_EXPECT_VERSION??WORLD_VERSION);
  assert.equal(state.stats.quality,quality);assert.deepEqual(state.stats.resolution,[1920,1080]);
  if(!datum)assert.ok(Math.abs(state.clearance-altitude)<.01);
  if(altitude<5000&&!process.env.PLANET_EXPECT_VERSION)assert.match(state.telemetry,/Desert/);
  const stones=state.instances.filter(p=>p[0]==='stone');
  console.log(name,state.clearance?.toFixed(2),state.times.toSorted((a,b)=>a-b)[3].toFixed(2),
   state.stats.ground.triangles,state.instances.length,stones.length,Math.max(0,...stones.map(p=>p[4])).toFixed(2));
  await page.screenshot({path:dir+'/'+name+'.png'});
  if(process.env.PLANET_CLIPS==='1'&&['gorge','sand'].includes(name)){
   await mkdir(dir+'/'+name,{recursive:true});
   let first;
   for(let i=0;i<96;i++){
    const frame=await page.evaluate(({i,altitude})=>{
     const p=planetProbe,canvas=document.querySelector('#sky'),s=1-Math.cos(2*Math.PI*i/95);
     if(altitude<3)p.walkTo(0,s*2);
     else p.shiftTo(s*195,0,altitude);
     p.freezeAt(35);
     return {data:canvas.toDataURL('image/png').split(',')[1],clearance:p.eyeClearance(),
      error:canvas.getContext('webgl2').getError()};
    },{i,altitude:state.clearance});
    assert.ok(Math.abs(frame.clearance-state.clearance)<.01);assert.equal(frame.error,0);
    if(i===0)first=frame.data;
    if(i===48)assert.ok(first!==frame.data);
    if(i===95)assert.ok(first===frame.data,'image must repeat on return');
    await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(frame.data,'base64'));
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
