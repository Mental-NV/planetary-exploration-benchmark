// Look upstream along the Night tributary, where the sea-level ray
// lands beyond the end of the water even for pixels over the channel.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {RADIUS,dot,seedFromText} from '../src/world.js';
import {landingFrame} from '../src/landing.js';
import {basinForSeed,forkCenter,localWaterLevel,watershedDirection} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/fork-tip';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto(demoURL+'?qa&fixed1080=1&edges');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.keyboard.press('h');
 const b=basinForSeed(seedFromText('Night'));
 const centre=y=>watershedDirection(b,forkCenter(b,y),y);
 const site=centre(-30700),target=centre(-25500),{east,north}=landingFrame(site);
 const yaw=Math.atan2(dot(target,east),dot(target,north)),points=[];
 for(let y=-26800;y<=-23500;y+=10){
  const r=b.fork*Math.sqrt(1-(Math.max(0,y+24000)/b.fork)**2);
  for(const fraction of [-1.6,-.8,-.4,0,.4,.8,1.6]){
   const d=watershedDirection(b,forkCenter(b,y)+fraction*r,y);
   const level=localWaterLevel(d,b);
   assert.equal(level>0,Math.abs(fraction)<1);
   points.push({d,y,fraction,level});
  }
 }
 await page.evaluate(({site,yaw})=>{
  document.querySelector('#seed').value='Night';
  document.querySelector('#regenerate').click();
  document.querySelector('#weather').value='0';
  document.querySelector('#vegetation').checked=false;
  planetProbe.galleryPose({site,altitude:3000,yaw,pitch:.36,light:'morning'});
 },{site,yaw});
 for(const alt of [900,1500,2000,3000,4200,6500,10000]){
  const modes=alt<4200?['normal']:['far','near'];
  for(const mode of modes){
   const row=await page.evaluate(async({alt,mode,yaw,points,radius})=>{
    const {projectMarker}=await import('/src/navigation.js');
    const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
    p.shiftTo(0,0,alt,{yaw,pitch:Math.atan2(alt,6100)});
    p.horizonScene(alt,mode,'survey');
    const view=p.view(),{eye,forward,right,up,lens}=view;
    const pixels=new Uint8Array(4*1920*1080);
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const dry=[],flooded=[],meshErrors=[];
    const terrain=p.terrainAt(points.map(s=>s.d));
    for(const [i,{d,y,fraction,level}] of points.entries()){
     const {metres,waterline}=terrain[i];
     const wet=level>0;
     const hit=d.map(v=>v*(1+(mode==='far'&&wet?level:metres)/radius));
     const [u,v]=projectMarker(hit,{worldCamera:eye,f:forward,r:right,up,lens},1920,1080);
     if((waterline<0)!==wet)meshErrors.push({y,fraction,waterline});
     const offset=4*((1079-Math.floor(v))*1920+Math.floor(u));
     if(pixels[offset+(wet?2:0)]<=100)(wet?dry:flooded).push({y,fraction,u,v,level,metres,waterline});
    }
    return {alt,mode,view,dry,flooded,meshErrors,stats:p.stats(),error:gl.getError()};
   },{alt,mode,yaw,points,radius:RADIUS});
   console.log(alt,mode,points.length,row.dry.length,row.flooded.length,row.meshErrors.length);
   assert.equal(row.error,0);assert.deepEqual(row.stats.resolution,[1920,1080]);
   assert.equal(row.stats.quality,'high');
   samples.push(row);
   await page.screenshot({path:dir+'/'+alt+'-'+mode+'.png'});
  }
 }
 assert.deepEqual(errors,[]);
 for(const row of samples)for(const key of ['dry','flooded','meshErrors']){
  assert.equal(row[key].length,0,[row.alt,row.mode,key].join(' '));
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),samples,errors}));
 await browser.close();
}
