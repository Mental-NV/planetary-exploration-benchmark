import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,riverCenter,watershedDirection} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';
import {dot,seedFromText} from '../src/world.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/deposition';
const seed='Voyager',b=basinForSeed(seedFromText(seed));
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],samples=[];
async function section({seed,y,height,kind}){
 const {planetProbe:p}=window,gl=document.querySelector('#sky').getContext('webgl2');
 const {RADIUS,seedFromText,scale}=await import('/src/world.js');
 const {relief}=await import('/src/landing.js');
 const {projectMarker}=await import('/src/navigation.js');
 const {basinForSeed,localWaterLevel,riverCenter,riverHalfWidth,watershedDirection}=await import('/src/inland-water.js');
 const key=seedFromText(seed),b=basinForSeed(key);
 p.watershedScene('Reed',y,height);
 // Use afternoon light to keep direct glint away from the sample strips.
 const solar=document.querySelector('#solar');
 solar.value=String(p.environment().solarHours+3.5);
 solar.dispatchEvent(new Event('input'));
 p.freezeAt(35);
 const view=p.view(),{eye:worldCamera,forward:f,right:r,up,lens}=view;
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 const read=()=>{
  const buffer=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer);
  return buffer;
 };
 read();
 p.freezeAt(35);
 const rgb=read();
 const at=(x,y)=>{
  const d=watershedDirection(b,x,y);
  const ground=relief(d,key,b),water=localWaterLevel(d,b);
  const pt=scale(d,1+Math.max(ground,water)/RADIUS);
  const [col,row]=projectMarker(pt,{worldCamera,f,r,up,lens},w,h).map(Math.floor);
  const i=4*(col+(h-row-1)*w);
  return [rgb[i],rgb[i+1],rgb[i+2]];
 };
 // Derive the inside of a bend independently from CPU centreline positions.
 const x=riverCenter(b,y);
 const inside=Math.sign(riverCenter(b,y-50)+riverCenter(b,y+50)-2*x);
 const mean=rows=>[0,1,2].map(c=>rows.reduce((s,v)=>s+v[c],0)/rows.length);
 const bands=[];
 if(kind==='bend'){
  for(const offset of [-450,-210,-110,-50,20,50,80,110,140,170,200,230]){
   const strip=side=>mean(Array.from({length:61},(_,i)=>{
    const station=y+10*(i-30);
    return at(riverCenter(b,station)+side*(riverHalfWidth(b,station)+offset),station);
   }));
   bands.push({offset,inner:strip(inside),outer:strip(-inside)});
  }
 }else{
  for(let offset=1800;offset>=-1800;offset-=100){
   const station=y+offset;
   bands.push({offset,rgb:mean(Array.from({length:51},(_,i)=>at(riverCenter(b,station)+(i-25)*10,station)))});
  }
 }
 const elapsed=[];
 for(let i=0;i<12;i++){
  const t=performance.now();
  p.freezeAt(35+i/30);
  read();
  elapsed.push(performance.now()-t);
 }
 p.freezeAt(35);
 const after=read();
 let changed=0,delta=0;
 for(let i=0;i<rgb.length;i++)if(after[i]!==rgb[i]){
  changed++;
  delta=Math.max(delta,Math.abs(after[i]-rgb[i]));
 }
 const rewind=!changed;
 return {view,stats:p.stats(),env:p.environment(),error:gl.getError(),bands,inside,rewind,
  changed,delta,medianMs:elapsed.sort((a,b)=>a-b)[5]};
}
async function fly(page,name,y){
 const frame=landingFrame(watershedDirection(b,riverCenter(b,y),y));
 const yaw=Math.atan2(-dot(b.north,frame.east),-dot(b.north,frame.north));
 const look={yaw,pitch:.49};
 await mkdir(dir+'/'+name,{recursive:true});
 let first;
 for(let i=0;i<=96;i++){
  const {png,view,error}=await page.evaluate(({k,look})=>{
   const z=1550-38*k;
   planetProbe.shiftTo(z*Math.sin(look.yaw)*-1,z*Math.cos(look.yaw)*-1,950,look);
   planetProbe.freezeAt(35+k/24);
   const canvas=document.querySelector('#sky');
   return {png:canvas.toDataURL().split(',')[1],view:planetProbe.view(),error:canvas.getContext('webgl2').getError()};
  },{k:Math.min(i,96-i),look});
  assert.equal(error,0);
  if(i===0)first={png,view};
  if(i===96){
   assert.deepEqual(view,first.view);
   assert.ok(png===first.png,name+' motion rewind');
  }else await writeFile(dir+'/'+name+'/'+i+'.png',Buffer.from(png,'base64'));
 }
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 await page.evaluate(seed=>{
  document.querySelector('#seed').value=seed;
  document.querySelector('#regenerate').click();
  document.querySelector('#weather').value='0';
  document.querySelector('#vegetation').checked=false;
 },seed);
 for(const [name,y,height,kind] of [['west',-23000,2450,'bend'],['east',-43000,2450,'bend'],
  ['mouth',b.mouth,6000,'mouth'],['orbit',b.mouth,16000,'mouth']]){
  const row=await page.evaluate(section,{seed,y,height,kind});
  samples.push({name,y,height,...row});
  await page.screenshot({path:dir+'/'+name+'.png'});
  console.log(name,row.inside,row.medianMs,row.changed,row.delta);
  assert.deepEqual(row.stats.resolution,[1920,1080]);
  assert.equal(row.stats.quality,'high');
  assert.equal(row.error,0);
  if(process.env.PLANET_CLIPS==='1'&&['east','mouth'].includes(name))await fly(page,name,y);
 }
 for(const row of samples)assert.ok(row.rewind,row.name);
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/sections.json',JSON.stringify({seed,browser:browser.version(),samples,errors},null,2));
 await browser.close();
}

if(process.env.PLANET_COMPARE){
 const prior=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
 const warmth=rgb=>rgb[0]-rgb[2];
 for(const row of samples){
  const base=prior.samples.find(s=>s.name===row.name);
  assert.deepEqual(row.view,base.view);
  assert.deepEqual(row.env,base.env);
  assert.equal(row.stats.worldVersion,base.stats.worldVersion);
  if(row.name==='west'||row.name==='east'){
   assert.equal(row.inside,row.name==='west'?-1:1);
   for(const offset of [-110,80]){
    const contrast=s=>{
     const band=s.bands.find(b=>b.offset===offset);
     return warmth(band.inner)-warmth(band.outer);
    };
    console.log(row.name,offset,contrast(base),contrast(row));
    assert.ok(contrast(row)>10&&contrast(row)-contrast(base)>5);
   }
  }else{
   const center=s=>warmth(s.bands.find(b=>b.offset===0).rgb);
   console.log(row.name,center(base),center(row));
   assert.ok(center(row)-center(base)>15);
  }
 }
}
