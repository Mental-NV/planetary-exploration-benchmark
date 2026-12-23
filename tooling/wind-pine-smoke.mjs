import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,dot,seedFromText} from '../src/world.js';
import {landingFrame,relief} from '../src/landing.js';
import {basinForSeed,watershedDirection} from '../src/inland-water.js';
import {PREVAILING_WIND} from '../src/biomes.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/wind-pine';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [label,name,id,x,y,height,distance,side] of [
  ['leader','Voyager','Reed',3430,35277,2,15,1],
  ['grove','Voyager','Reed',4143,31839,2,16,-1],
  ['slope','Voyager','Reed',3430,35277,100,168,1],
  ['highland','Night','Reed',4284,30189,2,18,-1],
  ['ridge','Aster','Vale',11000,29597,2,14,1]
 ]){
  const seed=seedFromText(name),primary=basinForSeed(seed),b=id==='Reed'?primary:primary.secondary;
  const frame=landingFrame(watershedDirection(b,x,y)),datum=relief(frame.d,seed);
  const heading=Math.atan2(dot(frame.north,PREVAILING_WIND),dot(frame.east,PREVAILING_WIND));
  // Look perpendicular to the prevailing flow, so lean is visible in profile.
  const yaw=-heading+(side<0?Math.PI:0);
  const pose=await page.evaluate(({name,x,y,id,height,yaw,distance,datum,radius})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#seed').value=name;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
   document.querySelector('#wind').value='2';
   p.watershedScene(id,y,height,x);
   const dx=-distance*Math.sin(yaw),dy=-distance*Math.cos(yaw);
   p.shiftTo(dx,dy,height,{yaw});
   const eye=(Math.hypot(...p.view().eye)-1)*radius;
   p.shiftTo(dx,dy,height,{pitch:Math.atan2(eye-datum-5,distance)});
   const stand=p.propInstances(120).filter(r=>['windPine','pine','conifer'].includes(r[0]));
   const nearest=stand.sort((a,b)=>Math.hypot(a[1],a[2])-Math.hypot(b[1],b[2]))[0];
   const times=[];
   for(let i=0;i<9;i++){
    const t=performance.now();p.freezeAt(35+i/24);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    if(i)times.push(performance.now()-t);
   }
   p.freezeAt(35);
   return {view:p.view(),stats:p.stats(),error:gl.getError(),clearance:p.eyeClearance(),dx,dy,
    times,nearest,wind:stand.filter(r=>r[0]==='windPine').length,total:stand.length};
  },{name,x,y,id,height,yaw,distance,datum,radius:RADIUS});
  results.push({label,name,id,x,y,heading,...pose});
  console.log(label,pose.nearest?.[0],pose.wind,pose.total,pose.clearance,pose.stats.props.triangles);
  assert.equal(pose.error,0);
  assert.deepEqual(pose.stats.resolution,[1920,1080]);
  assert.ok(Math.abs(pose.clearance-height)<.01);
  assert.ok(Math.hypot(pose.nearest[1],pose.nearest[2])<2);
  if(!process.env.PLANET_BASELINE){
   assert.equal(pose.nearest[0],'windPine');
   assert.ok(Math.cos(pose.nearest[5]-heading)>.97);
  }
  const initial=await page.screenshot({path:dir+'/'+label+'.png'});
  await page.evaluate(()=>planetProbe.freezeAt(35.5));
  assert.ok(!initial.equals(await page.screenshot()));
  await page.evaluate(()=>planetProbe.freezeAt(35));
  assert.ok(initial.equals(await page.screenshot()));
  if(label==='leader'&&process.env.PLANET_CLIPS==='1'){
   await mkdir(dir+'/walk',{recursive:true});
   for(let i=0;i<96;i++){
    const {data,clearance,error}=await page.evaluate(({i,dx,dy,yaw})=>{
     const p=planetProbe,canvas=document.querySelector('#sky');
     const s=2*(1-Math.cos(i*2*Math.PI/95));
     p.walkTo(dx+s*Math.cos(yaw),dy-s*Math.sin(yaw));
     p.freezeAt(35+i/24);
     return {data:canvas.toDataURL('image/png').split(',')[1],clearance:p.eyeClearance(),
      error:canvas.getContext('webgl2').getError()};
    },{i,dx:pose.dx,dy:pose.dy,yaw});
    assert.ok(Math.abs(clearance-2)<.01);assert.equal(error,0);
    await writeFile(dir+'/walk/'+i+'.png',Buffer.from(data,'base64'));
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
