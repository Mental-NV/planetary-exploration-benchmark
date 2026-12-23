// Observe the same low sun over a sheltered lake margin and open water.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import {seedFromText} from '../src/world.js';
import {basinForSeed,basinShape,watershedDirection} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/lake-light';
const url='http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],rows=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto(url);
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const seed of ['Aster','Night']){
  const b=basinForSeed(seedFromText(seed)).secondary;
  let lo=-1.4*b.width,hi=0;
  for(let i=0;i<42;i++){
   const x=(lo+hi)/2;
   if(basinShape(watershedDirection(b,x,0),b)<1)hi=x;else lo=x;
  }
  await page.evaluate(seed=>{
   document.querySelector('#seed').value=seed;
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
  },seed);
  for(const [name,x,pitch] of [['bank',lo-4,.21],['shelf',lo+8,.088],['open',0,.088]]){
   const site=watershedDirection(b,x,0);
   const result=await page.evaluate(({site,pitch})=>{
    const p=planetProbe,c=document.querySelector('#sky'),gl=c.getContext('webgl2');
    const pose=p.galleryPose({site,altitude:2,pitch,light:'dusk'});
    const read=(wind,waves,t)=>{
     document.querySelector('#wind').value=wind;
     document.querySelector('#waves').value=waves;
     p.freezeAt(t);
     const data=new Uint8Array(c.width*c.height*4);
     gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
     return data;
    };
    const pics={},samples=[];
    const still=read(0,0,35);
    pics.still=c.toDataURL('image/png').split(',')[1];
    let last;
    for(const [tag,wind] of [['calm',0],['wind',2],['return',0]]){
     const a=read(wind,1,35);
     if(tag!=='return')pics[tag]=c.toDataURL('image/png').split(',')[1];
     const b=read(wind,1,35.6);
     let bright=0,error=0,delta=0,control=0,total=0;
     for(let y=0;y<440;y++)for(let x=650;x<1270;x++){
      const i=4*(y*c.width+x);
      if(a[i]>160&&a[i]>a[i+2]+45)bright++;
      for(let k=i;k<i+3;k++){
       if(tag==='return')error+=a[k]!==last[k];
       delta+=(a[k]-b[k])**2;
       control+=(a[k]-still[k])**2;
       total++;
      }
     }
     if(tag==='calm')last=a;
     samples.push({tag,bright,delta:Math.sqrt(delta/total),control:Math.sqrt(control/total),error});
    }
    return {pics,pose,samples,stats:p.stats(),glError:gl.getError(),surface:p.terrainAt([site])[0]};
   },{site,pitch});
   const {pics,...row}=result;
   rows.push({seed,name,...row});
   for(const [tag,data] of Object.entries(pics))await writeFile(dir+'/'+seed+'-'+name+'-'+tag+'.png',Buffer.from(data,'base64'));
   console.log(seed,name,row.surface.waterline.toFixed(2),row.samples.slice(0,2).map(s=>[s.bright,s.delta.toFixed(2),s.control.toFixed(2)]));
   assert.equal(row.glError,0);assert.equal(row.stats.quality,'high');assert.deepEqual(row.stats.resolution,[1920,1080]);
   assert.equal(row.surface.waterline>0,name==='bank');
   assert.equal(row.samples[2].error,0);
   assert.ok(Math.abs(row.pose.sunElevation-2.58)<.01);
   if(process.env.PLANET_CLIPS==='1'&&seed==='Aster'){
    await mkdir(dir+'/'+name,{recursive:true});
    for(let i=0;i<96;i++){
     const {data,error}=await page.evaluate(i=>{
      const c=document.querySelector('#sky');
      document.querySelector('#wind').value='2';
      planetProbe.freezeAt(35+i/24);
      return {data:c.toDataURL('image/png').split(',')[1],error:c.getContext('webgl2').getError()};
     },i);
     assert.equal(error,0);
     await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(data,'base64'));
    }
   }
  }
 }
 assert.deepEqual(errors,[]);
 for(const {seed,name,samples:[calm,wind]} of rows){
  const open=rows.find(r=>r.seed===seed&&r.name==='open').samples[1];
  assert.ok(open.bright>1000&&open.delta>10);
  // Calm and shallow water should retain ripples, without the broad
  // streak in the foreground when the open lake catches the wind.
  for(const sample of name==='open'?[calm]:[calm,wind]){
   assert.ok(sample.bright<.1*open.bright,seed+' '+name+' foreground glint');
   assert.ok(sample.control<.4*open.control,seed+' '+name+' departure from still');
   assert.ok(sample.delta>.1&&sample.delta<.2*open.delta,seed+' '+name+' motion');
  }
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),rows,errors},null,2));
 await browser.close();
}
