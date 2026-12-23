// W2c. Revisit the largest raised patches inside the 3.4 lake rims.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,seedFromText} from '../src/world.js';
import {basinForSeed,watershedDirection,localWaterLevel,WORLD_VERSION} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/lake-rim';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [seed,reed,vale] of [
  ['Aster',[7097,9866],[6265,10348]],['Voyager',[6359,12651],[1014,-13070]],
  ['Night',[955,-14492],[1143,-10536]],['123',[1098,-12127],[1005,-13036]]
 ]){
  const primary=basinForSeed(seedFromText(seed));
  await page.evaluate(seed=>{
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
  },seed);
  for(const [b,[x,y]] of [[primary,reed],[primary.secondary,vale]]){
   const point=watershedDirection(b,x,y);
   assert.equal(localWaterLevel(point,primary),b.level);
   const poses=[];
   for(const waves of [0,3]){
    const state=await page.evaluate(({x,y,id,point,waves})=>{
     document.querySelector('#waves').value=String(waves);
     planetProbe.watershedScene(id,y,2,x);
     return {view:planetProbe.view(),summary:document.querySelector('#telemetry').textContent,
      surface:planetProbe.terrainAt([point])[0],stats:planetProbe.stats(),clearance:planetProbe.eyeClearance(),
      instances:planetProbe.propInstances(25).length,error:document.querySelector('#sky').getContext('webgl2').getError()};
    },{x,y,id:b.id,point,waves});
    assert.equal(state.error,0);assert.equal(state.stats.worldVersion,WORLD_VERSION);
    assert.deepEqual(state.stats.resolution,[1920,1080]);
    state.hover=(Math.hypot(...state.view.eye)-1)*RADIUS-b.level;
    poses.push(state);
    if(!waves)await page.screenshot({path:dir+'/'+seed+'-'+b.id+'.png'});
   }
   samples.push({seed,id:b.id,x,y,level:b.level,poses});
   console.log(seed,b.id,poses[0].hover.toFixed(3),poses[0].summary);
  }
 }
 assert.deepEqual(errors,[]);
 for(const {level,poses} of samples){
  assert.deepEqual(poses[0].view,poses[1].view);
  for(const p of poses){
   assert.match(p.summary,/Inland water/);
   assert.ok(p.surface.waterline<0&&Math.abs(p.surface.metres-level)<.05);
   assert.equal(p.instances,0);
   assert.ok(Math.abs(p.clearance-2)<.01&&Math.abs(p.hover-2)<.01);
  }
 }
}finally{
 await writeFile(dir+'/samples.json',JSON.stringify({browser:browser.version(),errors,samples},null,2));
 await browser.close();
}
