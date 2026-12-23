import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,riverCenter,riverHalfWidth} from '../src/inland-water.js';
import {seedFromText} from '../src/world.js';
import {SWELL_CELLS} from '../src/water-waves.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/swell';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 const reed=basinForSeed(seedFromText('Aster')),y=reed.mouth-100;
 const shoal={y,x:riverCenter(reed,y)+riverHalfWidth(reed,y)};
 for(const mask of [true,false]){
  await page.goto('http://127.0.0.1:4173/?qa'+(mask?'&edges':''));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  await page.keyboard.press('h');
  await page.evaluate(()=>{
   document.querySelector('#weather').value='0';
   document.querySelector('#vegetation').checked=false;
  });
  for(const name of ['ocean','shoal']){
   const state=await page.evaluate(({name,x,y,mask})=>{
    const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
    const waves=document.querySelector('#waves');
    waves.value='0';
    if(name==='ocean')p.galleryPose({site:'sea',altitude:2,yaw:4.2,pitch:.016,light:'morning'});
    else{
     p.watershedScene('Reed',y,15,x);
     p.shiftTo(0,0,15,{yaw:0,pitch:Math.PI/2});
    }
    const start=p.view(),clearance=p.eyeClearance(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const bytes=new Uint8Array(w*h*4);
    const frames=[];
    let original=null;
    for(const t of [0,32,33,34,35,36,37,38,39,40,41,42,43]){
     waves.value=t?'3':'0';
     const begin=performance.now();
     p.freezeAt(t);
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     const readMs=performance.now()-begin;
     let peak=0,gaps=0,wet=0,changed=0,square=0;
     if(!original)original=bytes.slice();
     if(mask){
      for(let x=0;x<w;x++){
       let sky=false;
       for(let y=0;y<h;y++){
        const i=4*(y*w+x);
        if((bytes[i+2]>100)!==(original[i+2]>100))changed++;
        if(bytes[i+2]>100){
         wet++;peak=Math.max(peak,y);
         if(sky)gaps++;
        }else if(bytes[i]<100)sky=true;
       }
      }
     }else{
      for(let i=0;i<bytes.length;i++)square+=(original[i]-bytes[i])**2;
     }
     frames.push({t,peak,gaps,wet,changed,readMs,rms:Math.sqrt(square/(3*w*h)),counts:p.stats().ground});
    }
    return {start,finish:p.view(),clearance,after:p.eyeClearance(),frames,error:gl.getError(),stats:p.stats()};
   },{name,mask,...shoal});
   const {frames}=state;
   samples.push({name,mask,...state});
   const highest=frames.reduce((a,f)=>f.peak>a.peak?f:a);
   const max=key=>Math.max(...frames.map(f=>f[key]));
   console.log(name,mask,highest.t,highest.peak-frames[0].peak,max('gaps'),max('changed'),max('rms'));
   assert.equal(state.error,0);
   assert.deepEqual(state.start,state.finish);
   assert.equal(state.clearance,state.after);
   assert.deepEqual(state.stats.resolution,[1920,1080]);
   assert.equal(state.stats.quality,'high');
   const extra=name==='ocean'?1:0;
   for(const f of frames.slice(1)){
    assert.equal(f.counts.draws-frames[0].counts.draws,extra);
    assert.equal(f.counts.triangles-frames[0].counts.triangles,extra*2*SWELL_CELLS**2);
   }
   if(mask){
    assert.equal(max('gaps'),0);
    if(name==='ocean'){
     assert.ok(highest.peak-frames[0].peak>=5,'no resolved moving crest against sky');
     assert.ok(max('changed')>1000);
    }else{
     assert.ok(frames[0].wet>100000&&frames[0].wet<1920*1080-100000,'need a mixed shore');
     assert.equal(max('changed'),0,'surf moved the shore');
    }
   }else assert.ok(max('rms')>2,'waves must change visible water');
   const crest=samples.find(s=>s.name===name&&s.mask).frames.reduce((a,f)=>f.peak>a.peak?f:a);
   const time=crest.t||35;
   await page.evaluate(t=>planetProbe.freezeAt(t),time);
   await page.screenshot({path:dir+'/'+name+(mask?'-mask':'')+'.png'});
   if(!mask&&process.env.PLANET_CLIPS==='1'){
    await mkdir(dir+'/'+name,{recursive:true});
    for(let i=0;i<60;i++){
     const data=await page.evaluate(s=>{
      planetProbe.freezeAt(s);
      return document.querySelector('#sky').toDataURL('image/png').split(',')[1];
     },time-1.25+i/24);
     await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(data,'base64'));
    }
   }
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/poses.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
