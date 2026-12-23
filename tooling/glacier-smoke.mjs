import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,glacierCenter,watershedDirection,WORLD_VERSION} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';
import {dot,seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/glacier';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const seed of ['123','Voyager']){
  const b=basinForSeed(seedFromText(seed));
  await page.evaluate(seed=>{
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
  },seed);
  for(const [name,s,x,alt,pitch,turn] of [
   ['face',-900,0,1000,.19,0],['margin',3200,-3400,1000,.56,1.63],
   ['ice',b.terminus+1010,0,2,1.14,0],['downhill',b.terminus+1010,0,100,.32,Math.PI],
   ['snow',6300,-4900,2,1.05,0]
  ]){
   const y=b.length*2.4+s,east=glacierCenter(b,s)+x,d=watershedDirection(b,east,y);
   const frame=landingFrame(d),yaw=Math.atan2(dot(b.north,frame.east),dot(b.north,frame.north))+turn;
   const state=await page.evaluate(({y,east,yaw,alt,pitch})=>{
    const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
    p.watershedScene('Reed',y,alt,east);p.shiftTo(0,0,alt,{yaw,pitch});
    const times=[],read=()=>{
     p.redraw();
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    };
    read();
    for(let i=0;i<7;i++){
     const t=performance.now();read();times.push(performance.now()-t);
    }
    return {times,stats:p.stats(),view:p.view(),clearance:p.eyeClearance(),env:p.environment(),
     instances:p.propInstances(45).length,telemetry:document.querySelector('#telemetry').textContent,error:gl.getError()};
   },{y,east,yaw,alt,pitch});
   samples.push({name,seed,x:east,y,alt,pitch,yaw,...state});
   assert.equal(state.error,0);assert.ok(Math.abs(state.clearance-alt)<.01);
   assert.equal(state.stats.quality,'high');assert.deepEqual(state.stats.resolution,[1920,1080]);
   assert.equal(state.stats.worldVersion,process.env.PLANET_EXPECT_VERSION??WORLD_VERSION);
   console.log(seed,name,state.telemetry,[...state.times].sort((a,b)=>a-b)[3].toFixed(2),state.instances);
   await page.screenshot({path:dir+'/'+seed+'-'+name+'.png'});
   if(name==='ice'&&!process.env.PLANET_EXPECT_VERSION){
    assert.match(state.telemetry,/Snow & ice/);
    assert.equal(state.instances,0);
   }
   if(name==='ice'&&seed==='123'&&process.env.PLANET_CLIPS==='1'){
    await mkdir(dir+'/crossing',{recursive:true});
    let first;
    for(let i=0;i<96;i++){
     const frame=await page.evaluate(({yaw,i})=>{
      const p=planetProbe,canvas=document.querySelector('#sky');
      const s=.7*(1-Math.cos(i*2*Math.PI/95));
      p.walkTo(s*Math.cos(yaw),-s*Math.sin(yaw));
      p.freezeAt(35);
      return {data:canvas.toDataURL('image/png').split(',')[1],clearance:p.eyeClearance(),
       error:canvas.getContext('webgl2').getError()};
     },{yaw,i});
     assert.ok(Math.abs(frame.clearance-2)<.01);assert.equal(frame.error,0);
     if(i===0)first=frame.data;
     if(i===48)assert.ok(first!==frame.data);
     if(i===95)assert.ok(first===frame.data,'ice surface did not repeat on return');
     await writeFile(dir+'/crossing/'+i+'.png',Buffer.from(frame.data,'base64'));
    }
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
