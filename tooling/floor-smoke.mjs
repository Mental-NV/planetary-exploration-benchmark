// V3b forest floor, grassland, alpine slopes and dry controls, with and without vegetation.
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser,demoURL} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';
import {fromGeo,seedFromText} from '../src/world.js';
import {basinForSeed,glacierCenter,watershedDirection} from '../src/inland-water.js';
import {landingFrame,localDirection} from '../src/landing.js';
import {sites} from './ridge-sites.mjs';

const scree=process.env.PLANET_SCREE==='1';
const snow=process.env.PLANET_SNOW==='1';
const frozen=snow?['123','Voyager'].flatMap(seed=>{
 const b=basinForSeed(seedFromText(seed));
 const at=(s,x)=>watershedDirection(b,glacierCenter(b,s)+x,2.4*b.length+s);
 return [['ice-'+seed,at(b.terminus+1010,0),1.42,false,'morning',seed],
  ['snow-'+seed,at(6300,-4900),1.42,false,'morning',seed]];
}):[];
const fixed=snow||scree;
const dry=landingFrame(fromGeo(-3.5*Math.PI/180,104.5*Math.PI/180));
const bench=localDirection(landingFrame(sites[0][1]),2200,0);
const talus=[
 ['apron',localDirection(dry,0,-1510),1.42,false],
 ['dune',localDirection(dry,0,-150),1.42,false],
 ['bench',bench,1.42,false],['slope',bench,.66,true],
 ...sites.map(([seed,d])=>['ridge-'+seed,d,1.42,false,'morning',seed])
];
const dir=process.env.PLANET_EVIDENCE??'evidence/floor';
// Compare the same ground points in each image. A material that sticks
// to the camera would give a better match at the original pixel instead.
async function trackFloor({site,seed,spacing}){
 const {RADIUS,scale,fromGeo,unit,seedFromText}=await import('/src/world.js');
 const {localDirection,landingFrame,relief}=await import('/src/landing.js');
 const {projectMarker,worldToSite,rebaseView}=await import('/src/navigation.js');
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 const first=p.view(),origin=landingFrame(unit(first.eye)),points=[];
 const look={yaw:.63,pitch:1.42,roll:0},distance=2/Math.tan(look.pitch);
 for(let i=-20;i<=20;i++)for(let j=-20;j<=20;j++){
  points.push(localDirection(origin,distance*Math.sin(look.yaw)+i*spacing,distance*Math.cos(look.yaw)+j*spacing));
 }
 function read(){
  p.redraw();
  const {eye,forward,right,up,lens}=p.view();
  const data=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
  const pixels=p.terrainAt(points).map(({metres},i)=>{
   const [x,y]=projectMarker(scale(points[i],1+metres/RADIUS),{worldCamera:eye,f:forward,r:right,up,lens},w,h);
   if(x<6||x>w-6||y<6||y>h-6)throw Error('Floor sample outside view');
   return [x-.5,h-y-.5];
  });
  function luma([x,y],dx=0,dy=0){
   x+=dx;y+=dy;
   const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
   const at=k=>.21*data[k]+.72*data[k+1]+.07*data[k+2];
   const k=4*(a+b*w),j=k+4*w;
   return (1.-v)*((1.-u)*at(k)+u*at(k+4))+v*((1.-u)*at(j)+u*at(j+4));
  }
  return {pixels,luma};
 }
 const start=read(),original=start.pixels.map(x=>start.luma(x));
 const compare=()=>{
  const {pixels,luma}=read();
  const rms=(at,dx,dy)=>Math.sqrt(at.reduce((sum,xy,i)=>sum+(luma(xy,dx,dy)-original[i])**2,0)/points.length);
  return {tracked:rms(pixels),screen:rms(start.pixels),shift:Math.min(...[[0,-2],[0,2],[2,0],[-2,0]].map(d=>rms(pixels,...d)))};
 };
 const moves=[];
 for(let i=1;i<=8;i++){p.walkTo(i*.024,i*.005);moves.push(compare());}
 const pose=p.galleryPose({site,altitude:2,...look,light:'morning',eastOffset:32});
 const frame=landingFrame(fromGeo(pose.lat,pose.lon));
 const [x,y,z]=worldToSite(frame,relief(frame.d,seedFromText(seed)),scale(first.eye,RADIUS));
 p.shiftTo(x,y,2,rebaseView(origin,frame,look));
 p.shiftTo(x,y,z-p.nav().terrain);
 const eyeShift=RADIUS*Math.hypot(...p.view().eye.map((v,i)=>v-first.eye[i]));
 return {moves,reframe:compare(),eyeShift,error:gl.getError()};
}
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,site,pitch,plants,light='morning',seed='Aster'] of snow?frozen:scree?talus:[
  ['stand','temperate',.32,true],['moss','temperate',.84,true],['floor','temperate',1.42,false],
  ['tropical','tropical',.62,true],['tropical-floor','tropical',1.42,false,'noon'],['desert','desert',1.42,false],
  ['meadow','land',.21,true],['turf','land',1.42,false],['grassland','grass',.6,true],['soil','grass',1.42,false]
 ]){
  const row=await page.evaluate(({site,pitch,plants,light,seed})=>{
   const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
   if(document.querySelector('#seed').value!==seed){
    document.querySelector('#seed').value=seed;
    document.querySelector('#regenerate').click();
   }
   document.querySelector('#weather').value='0';
   document.querySelector('#vegetation').checked=plants;
   const meta=p.galleryPose({site,altitude:2,yaw:.63,pitch,light});
   const times=[],read=()=>{
    p.redraw();
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   };
   read();
   for(let i=0;i<9;i++){
    const start=performance.now();read();times.push(performance.now()-start);
   }
   const patch=detail=>{
    document.querySelector('#terrain-detail').value=detail;
    p.redraw();
    const pixels=new Uint8Array(512*512*4);
    gl.readPixels(704,284,512,512,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return pixels;
   };
   const on=patch(1),off=patch(0),replay=patch(1);
   let signal=0,gradient=0,changed=0;
   for(let i=0;i<on.length;i++){
    if(on[i]!==replay[i])changed++;
    if(i%4===3)continue;
    signal+=(on[i]-off[i])**2;
    if(i%2048>=4)gradient+=(on[i]-on[i-4])**2;
   }
   return {meta,stats:p.stats(),view:p.view(),env:p.environment(),clearance:p.eyeClearance(),
    error:gl.getError(),times,changed,signal:Math.sqrt(signal/(512*512*3)),gradient:Math.sqrt(gradient/(511*512*3))};
  },{site:BIOMES[site]??site,pitch,plants,light,seed});
  const median=[...row.times].sort((a,b)=>a-b)[4];
  const sample={name,seed,median,...row};
  samples.push(sample);
  console.log(name,median.toFixed(2),row.signal.toFixed(2),row.gradient.toFixed(2));
  assert.equal(row.changed,0);assert.equal(row.error,0);assert.ok(Math.abs(row.clearance-2)<.01);
  assert.deepEqual(row.stats.resolution,[1920,1080]);
  assert.equal(row.stats.quality,'high');
  await page.screenshot({path:dir+'/'+name+'.png'});
  if(['moss','meadow','slope','apron','dune','ice-123','snow-123'].includes(name)&&process.env.PLANET_CLIPS==='1'){
   const path=dir+'/'+(name==='moss'?'walk':name+'-walk');
   await mkdir(path,{recursive:true});
   sample.frames=[];
   for(let i=0;i<96;i++){
    const {data,clearance,error}=await page.evaluate(i=>{
     const p=planetProbe,canvas=document.querySelector('#sky');
     const s=.7*(1-Math.cos(i*2*Math.PI/95));
     p.walkTo(s*Math.cos(.63),-s*Math.sin(.63));
     p.freezeAt(35+i/24);
     return {data:canvas.toDataURL('image/png').split(',')[1],clearance:p.eyeClearance(),
      error:canvas.getContext('webgl2').getError()};
    },fixed?Math.min(i,95-i):i);
    assert.ok(Math.abs(clearance-2)<.01);assert.equal(error,0);
    const bytes=Buffer.from(data,'base64');
    sample.frames.push(createHash('sha256').update(bytes).digest('hex'));
    if(fixed&&i>=48)assert.equal(sample.frames[i],sample.frames[95-i]);
    await writeFile(path+'/'+i+'.png',bytes);
   }
   assert.ok(new Set(sample.frames).size>=48);
  }
  if(fixed?!plants:['floor','turf','soil'].includes(name)){
   // On steep ice the uphill side is close enough to leave the lens.
   sample.track=await page.evaluate(trackFloor,{site:BIOMES[site]??site,seed,spacing:snow?.009:.018});
   console.log('reframe',sample.track.reframe);
  }
 }
 assert.deepEqual(errors,[]);
 for(const {name,track} of samples){
  if(!track)continue;
  assert.equal(track.error,0);assert.ok(track.eyeShift<.001);
  if(fixed&&process.env.PLANET_RECORD==='1')continue;
  for(const step of track.moves){
   assert.ok(step.tracked<step.screen/2&&step.tracked<step.shift/2,name+' motion');
  }
  assert.ok(track.reframe.tracked<track.reframe.shift/2,name+' reframe');
 }
}finally{
 await writeFile(dir+'/views.json',JSON.stringify({browser:browser.version(),samples,errors},null,2));
 await browser.close();
}
