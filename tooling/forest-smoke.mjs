import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/forest';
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
 let stand;
 for(const [name,site,altitude,yaw,pitch,quality='high'] of [
  ['approach','temperate',1000,.63,.94],['canopy','temperate',100,.63,.54],
  ['trunks','temperate',2,Math.PI,.05],['stand','temperate',2,.63,-.19],
  ['edge','temperate',9,.63,.04],['coast','coast',2,.63,.04],
  ['warm','tropical',2,-1.2,-.15],['low','temperate',2,.63,-.19,'low'],
  ['return','temperate',2,.63,-.19]
 ]){
  const row=await page.evaluate(({site,altitude,yaw,pitch,quality})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   document.querySelector('#quality').value=quality;
   document.querySelector('#weather').value='0';
   const meta=p.galleryPose({site,altitude,yaw,pitch,light:'morning'});
   const view=p.view(),times=[];
   const read=t=>{
    const a=new Uint8Array(4);
    p.freezeAt(t);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);
   };
   read(35);
   for(let i=0;i<8;i++){
    const start=performance.now();read(35+i/24);times.push(performance.now()-start);
   }
   read(35);
   return {view,meta,times,stats:p.stats(),error:gl.getError(),clearance:p.eyeClearance()};
  },{site:BIOMES[site],altitude,yaw,pitch,quality});
  const sorted=[...row.times].sort((a,b)=>a-b),median=(sorted[3]+sorted[4])/2;
  samples.push({name,median,...row});
  console.log(name,median.toFixed(2),row.stats.props);
  assert.equal(row.error,0);assert.equal(row.stats.quality,quality);
  if(altitude===2)assert.ok(Math.abs(row.clearance-altitude)<.01);
  const image=await page.screenshot({path:dir+'/'+name+'.png'});
  if(name==='stand'){
   stand=image;
   await page.evaluate(()=>planetProbe.freezeAt(35.5));
   const wind=await page.screenshot({path:dir+'/wind.png'});
   assert.ok(!stand.equals(wind),'wind must animate the stand');
   await page.evaluate(()=>planetProbe.freezeAt(35));
   assert.ok(stand.equals(await page.screenshot()),'wind must rewind');
   if(process.env.PLANET_CLIPS==='1'){
    await mkdir(dir+'/walk',{recursive:true});
    for(let i=0;i<96;i++){
     const {data,clearance,error}=await page.evaluate(i=>{
      const p=planetProbe,canvas=document.querySelector('#sky');
      const s=1.5*(1-Math.cos(i*2*Math.PI/95));
      p.walkTo(s*Math.cos(.63),-s*Math.sin(.63));
      p.freezeAt(35+i/24);
      return {data:canvas.toDataURL('image/png').split(',')[1],clearance:p.eyeClearance(),
       error:canvas.getContext('webgl2').getError()};
     },i);
     assert.ok(Math.abs(clearance-2)<.01);assert.equal(error,0);
     await writeFile(dir+'/walk/'+i+'.png',Buffer.from(data,'base64'));
    }
   }
  }
  if(name==='return')assert.ok(stand.equals(image),'returning should reproduce the same trees');
 }
 const byName=Object.fromEntries(samples.map(s=>[s.name,s]));
 assert.deepEqual(byName.stand.view,byName.return.view);
 assert.deepEqual(byName.stand.stats.props,byName.return.stats.props);
 assert.ok(byName.stand.stats.props.instances>byName.low.stats.props.instances);
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
