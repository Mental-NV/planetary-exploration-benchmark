// A narrow bar separates a tidal inlet from the elevated river on seed
// 123. Check both edges against the CPU model and replay the approach.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {seedFromText} from '../src/world.js';
import {basinForSeed,watershedDirection,riverCenter,riverHalfWidth} from '../src/inland-water.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/inlet';
await mkdir(dir,{recursive:true});
const b=basinForSeed(seedFromText('123')),y=b.mouth+500;
const site=watershedDirection(b,riverCenter(b,y)-riverHalfWidth(b,y),y);
const browser=await launchBrowser(),errors=[],masks=[],views=[],frames=[];
async function inspect({altitude,mask}){
 const gl=document.querySelector('#sky').getContext('webgl2'),p=planetProbe;
 p.shiftTo(0,0,altitude);
 const view=p.view(),stats=p.stats();
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 const pixels=new Uint8Array(4*w*h);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),
  x=>x.toString(16).padStart(2,'0')).join('');
 if(!mask){
  const times=[];
  for(let i=0;i<9;i++){
   const start=performance.now();p.redraw();
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   times.push(performance.now()-start);
  }
  return {view,hash,stats,median:times.sort((a,b)=>a-b)[4],error:gl.getError()};
 }
 const {orbitalPick}=await import('/src/navigation.js');
 const {seedFromText}=await import('/src/world.js');
 const {relief}=await import('/src/landing.js');
 const {basinForSeed,waterlineFor}=await import('/src/inland-water.js');
 const seed=seedFromText('123'),basin=basinForSeed(seed);
 const signed=(x,y)=>{
  const d=orbitalPick(view.eye,view.forward,view.right,view.up,view.lens,x+.5,h-y-.5,w,h,basin);
  return waterlineFor(d,basin,relief(d,seed,basin));
 };
 let wet=0,dry=0,excluded=0,edges=0;
 const errors=[];
 for(let y=0;y<h;y++)for(let x=1;x<w;x++){
  const i=4*(y*w+x)+2;
  if((pixels[i]>100)!==(pixels[i-4]>100))edges++;
 }
 for(let y=8;y<h;y+=16)for(let x=8;x<w;x+=16){
  const line=signed(x,y),sign=line<0?-1:1;
  if(Math.abs(line)<=.05||[[2,0],[0,2],[-2,0],[0,-2]].some(([u,v])=>sign*signed(x+u,y+v)<=.05)){
   excluded++;continue;
  }
  if(line<0)wet++;else dry++;
  if(pixels[4*(y*w+x)+(line<0?2:0)]<=100)errors.push({x,y,line});
 }
 return {view,hash,stats,wet,dry,excluded,edges,errors,error:gl.getError()};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 for(const mask of [true,false]){
  await page.goto(demoURL+'?qa&fixed1080=1'+(mask?'&edges':''));
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  await page.keyboard.press('h');
  await page.evaluate(site=>{
   document.querySelector('#seed').value='123';
   document.querySelector('#regenerate').click();
   document.querySelector('#weather').value='0';
   document.querySelector('#adapt').checked=false;
   planetProbe.galleryPose({site,altitude:50,pitch:Math.PI/2,yaw:0,light:'morning'});
  },site);
  for(const altitude of [8,12,16,18,24,50,100,200,400,700,1000]){
   const row=await page.evaluate(inspect,{altitude,mask});
   (mask?masks:views).push({altitude,...row});
   assert.equal(row.error,0);assert.equal(row.stats.quality,'high');
   assert.deepEqual(row.stats.resolution,[1920,1080]);
   console.log(altitude,...(mask?[row.wet,row.dry,row.excluded,row.edges,row.errors.length]:[row.median.toFixed(2)]));
  }
 }
 assert.deepEqual(masks.map(r=>r.view),views.map(r=>r.view));
 if(process.env.PLANET_COMPARE){
  const control=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  const images=rows=>rows.map(({altitude,view,hash})=>({altitude,view,hash}));
  assert.deepEqual(images(masks),images(control.masks),'inlet masks');
  assert.deepEqual(images(views),images(control.views),'inlet colors');
 }
 if(process.env.PLANET_CLIPS==='1'){
  await mkdir(dir+'/flight',{recursive:true});
  for(let i=0;i<96;i++){
   const png=await page.evaluate(i=>{
    const alt=8+75*(1.-Math.cos(Math.PI*i/47));
    planetProbe.shiftTo(0,0,alt);planetProbe.freezeAt(35+i/24);
    return document.querySelector('#sky').toDataURL('image/png').split(',')[1];
   },Math.min(i,95-i));
   const bytes=Buffer.from(png,'base64');
   frames.push(createHash('sha256').update(bytes).digest('hex'));
   if(i>=48)assert.equal(frames[i],frames[95-i]);
   await writeFile(dir+'/flight/'+i+'.png',bytes);
  }
  assert.equal(new Set(frames).size,48);
 }
 assert.deepEqual(errors,[]);
 for(const row of masks){
  assert.ok(row.wet&&row.dry);
  if(process.env.PLANET_RECORD==='1')continue;
  assert.equal(row.errors.length,0,String(row.altitude));
  // The river and the nearby inlet occupy at most a few intervals
  // per row in these close views. Planet-sized float rounding can
  // break both edges into thousands of spurious wet/dry changes.
  if(row.altitude<=100)assert.ok(row.edges<=3*1080,'fragmented inlet at '+row.altitude);
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),masks,views,frames,errors}));
 await browser.close();
}
