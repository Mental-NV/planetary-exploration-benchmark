import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,riverCenter,riverHalfWidth,watershedDirection} from '../src/inland-water.js';
import {landingFrame,relief} from '../src/landing.js';
import {worldToSite} from '../src/navigation.js';
import {dot,scale,seedFromText,RADIUS} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/bank';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 const seed=seedFromText('Aster'),b=basinForSeed(seed),y=b.mouth+6500;
 const edge=riverCenter(b,y)+riverHalfWidth(b,y);
 const point=distance=>watershedDirection(b,edge+distance,y);
 const frame=landingFrame(point(145)),datum=relief(frame.d,seed);
 const yaw=Math.atan2(-dot(b.east,frame.east),-dot(b.east,frame.north));
 await page.evaluate(y=>{
  document.querySelector('#weather').value='0';
  document.querySelector('#adapt').checked=false;
  planetProbe.watershedScene('Reed',y,2);
 },y);
 for(const [name,offset,pitch,weather] of [
  ['gravel',65,.65,0],['wet',9,.61,0],['edge',3,.52,0],
  ['shade',3,.52,.72],['grazing',-7,.13,0],['bed',-7,1.35,0]
 ]){
  const [x,z]=worldToSite(frame,datum,scale(point(offset),RADIUS+relief(point(offset),seed)));
  const state=await page.evaluate(({x,z,pitch,yaw,weather})=>{
   document.querySelector('#weather').value=weather;
   planetProbe.shiftTo(x,z,2,{yaw,pitch});
   const gl=document.querySelector('#sky').getContext('webgl2');
   return {view:planetProbe.view(),env:planetProbe.environment(),nav:planetProbe.nav(),
    stats:planetProbe.stats(),clearance:planetProbe.eyeClearance(),error:gl.getError()};
  },{x,z,pitch,yaw,weather:weather===0?'0':'.72'});
  assert.equal(state.error,0);
  assert.equal(state.env.weatherAmount,weather);
  assert.ok(Math.abs(state.clearance-2)<.01);
  assert.deepEqual(state.stats.resolution,[1920,1080]);
  assert.equal(state.stats.quality,'high');
  const control=await page.evaluate(()=>{
   const gl=document.querySelector('#sky').getContext('webgl2');
   const read=value=>{
    const el=document.querySelector('#terrain-detail');
    el.value=value;el.dispatchEvent(new Event('input'));
    const rgba=new Uint8Array(512*256*4);
    gl.readPixels(704,180,512,256,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return rgba;
   };
   const off=read('0'),view=planetProbe.view(),clearance=planetProbe.eyeClearance(),on=read('1');
   let sum=0;
   for(let i=0;i<off.length;i++)sum+=(off[i]-on[i])**2;
   return {view,clearance,error:gl.getError(),rms:Math.sqrt(sum/(512*256*3))};
  });
  assert.equal(control.error,0);
  assert.deepEqual(control.view,state.view);
  assert.equal(control.clearance,state.clearance);
  if(name==='bed'||name==='gravel')assert.ok(control.rms>2,name+' should resolve material detail');
  state.detailRms=control.rms;
  samples.push({name,offset,...state});
  await page.screenshot({path:dir+'/'+name+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log({samples:samples.length,errors});
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
