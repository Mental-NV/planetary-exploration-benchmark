// Oblique controls on both possible fork routes and the largest spillway
// correction. A fixed height above mean radius keeps the camera unchanged.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {RADIUS,dot,seedFromText} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {basinForSeed,forkCenter,riverCenter,watershedDirection} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/valley';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('h');
 for(const [seed,id,side,y] of [['Night','Reed',1,-25500],['Night','Reed',-1,-25500],
    ['Voyager','Vale',0,-18000],['123','Reed',0,-17500],['Survey-c56a77f85c','Vale',0,-20100]]){
  const primary=basinForSeed(seedFromText(seed)),b=id==='Reed'?primary:primary.secondary;
  const x=t=>side?forkCenter({...b,forkSide:side},t):riverCenter(b,t);
  const target=watershedDirection(b,x(y),y);
  const name=[seed,id,side].join('-');
  await page.evaluate(seed=>{
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
  },seed);
  const site=watershedDirection(b,x(y-5200),y-5200);
  const {east,north}=landingFrame(site);
  const yaw=Math.atan2(dot(target,east),dot(target,north)),pitch=.36;
  const state=await page.evaluate(({site,yaw,pitch,radius})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   p.galleryPose({site,altitude:3000,yaw,pitch,light:'morning'});
   const offset=(Math.hypot(...p.view().eye)-1)*radius-3000;
   p.shiftTo(0,0,3000-offset,{yaw,pitch});
   return {view:p.view(),env:p.environment(),stats:p.stats(),error:gl.getError(),alt:3000-offset};
  },{site,yaw,pitch,radius:RADIUS});
  assert.equal(state.error,0);assert.equal(state.stats.quality,'high');
  assert.deepEqual(state.stats.resolution,[1920,1080]);
  assert.ok(Math.abs((Math.hypot(...state.view.eye)-1)*RADIUS-3000)<.001);
  await page.screenshot({path:dir+'/'+name+'.png'});
  const motion=await page.evaluate(({yaw,pitch,alt})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   let first;
   const frames=[];
   for(let i=0;i<=96;i++){
    const start=performance.now();
    p.shiftTo(0,0,alt,{yaw:yaw+.23*Math.sin(i*Math.PI/96),pitch});
    const pixels=new Uint8Array(4*1920*1080);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const ms=performance.now()-start;
    if(!i)first=pixels;
    if(i===96&&!first.every((v,k)=>v===pixels[k]))throw Error('Return image changed');
    frames.push({view:p.view(),ms});
   }
   if(gl.getError())throw Error('GL error during sweep');
   return frames;
  },{yaw,pitch,alt:state.alt});
  const times=motion.slice(1).map(f=>f.ms).sort((a,b)=>a-b);
  samples.push({name,site,target,...state,motion});
  console.log(name,state.stats.worldVersion,times[48],state.stats.ground.triangles);
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/views.json',JSON.stringify({browser:browser.version(),samples,errors}));
 await browser.close();
}
