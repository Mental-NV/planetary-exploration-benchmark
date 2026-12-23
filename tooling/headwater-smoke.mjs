// Same planet-fixed views along the upper reach in cold and warm catchments.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,watershedDirection,riverCenter,glacierCenter,WORLD_VERSION} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';
import {dot,seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/headwater';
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
 for(const seed of ['Voyager','123','Aster']){
  const b=basinForSeed(seedFromText(seed));
  await page.evaluate(seed=>{
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
  },seed);
  for(const [name,y,alt,pitch,offset,turn] of [
   ['inlet',b.length*.9,1000,.065,0,0],['valley',b.length*1.72,1000,.095,0,0],
   ['source',b.length*2.35,100,-.08,0,0],['rim',b.length*2.32,1000,.4,-7900,1.3],
   ['return',b.length*2.26,1000,.165,0,Math.PI],
   ['lift',b.length*2.4+3300,1000,.55,0,Math.PI]
  ]){
   const x=name==='lift'?glacierCenter(b,3300):riverCenter(b,y)+offset;
   const dirAt=watershedDirection(b,x,y),frame=landingFrame(dirAt);
   const yaw=Math.atan2(dot(b.north,frame.east),dot(b.north,frame.north))+turn;
   const state=await page.evaluate(({x,y,alt,pitch,yaw})=>{
    const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
    const t=performance.now();
    p.watershedScene('Reed',y,alt,x);p.shiftTo(0,0,alt,{pitch,yaw});
    const times=[],read=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    read();
    const setup=performance.now()-t;
    for(let i=0;i<7;i++){
     const t0=performance.now();p.redraw();read();times.push(performance.now()-t0);
    }
    return {setup,times,view:p.view(),env:p.environment(),stats:p.stats(),clearance:p.eyeClearance(),
     telemetry:document.querySelector('#telemetry').textContent,error:gl.getError()};
   },{x,y,alt,pitch,yaw});
   samples.push({name,seed,x,y,alt,pitch,yaw,...state});
   assert.equal(state.error,0);assert.equal(state.stats.worldVersion,process.env.PLANET_EXPECT_VERSION??WORLD_VERSION);
   assert.equal(state.stats.quality,'high');
   assert.deepEqual(state.stats.resolution,[1920,1080]);
   assert.ok(Math.abs(state.clearance-alt)<.01);
   if(name!=='rim'&&name!=='lift')assert.match(state.telemetry,/Inland water/);
   console.log(seed,name,state.setup.toFixed(0),[...state.times].sort((a,b)=>a-b)[3].toFixed(2),state.stats.ground.triangles);
   await page.screenshot({path:dir+'/'+seed+'-'+name+'.png'});
   if(process.env.PLANET_CLIPS==='1'&&seed==='Voyager'&&['valley','lift'].includes(name)){
    const clip=name==='lift'?'lift':'flight';
    await mkdir(dir+'/'+clip,{recursive:true});
    for(let i=0;i<96;i++){
     const {data,clearance,error}=await page.evaluate(({yaw,i})=>{
      const p=planetProbe,canvas=document.querySelector('#sky'),s=i*8;
      p.shiftTo(s*Math.sin(yaw),s*Math.cos(yaw),1000);
      p.freezeAt(35+i/24);
      return {data:canvas.toDataURL('image/png').split(',')[1],clearance:p.eyeClearance(),
       error:canvas.getContext('webgl2').getError()};
     },{yaw,i});
     assert.ok(Math.abs(clearance-1000)<.01);assert.equal(error,0);
     await writeFile(dir+'/'+clip+'/'+i+'.png',Buffer.from(data,'base64'));
    }
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
