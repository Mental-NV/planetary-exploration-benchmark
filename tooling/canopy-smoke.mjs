import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/canopy';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
function comparePasses({site,altitude}){
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 const checkbox=document.querySelector('#vegetation');
 p.galleryPose({site,altitude,pitch:Math.PI/2,yaw:0,light:'morning'});
 const initial=JSON.stringify(p.view());
 function read(mode,enabled){
  checkbox.checked=enabled;
  p.horizonScene(altitude,mode,'survey');
  if(JSON.stringify(p.view())!==initial)throw Error('Pose moved between passes');
  const data=new Uint8Array(4*960*540);
  gl.readPixels(480,270,960,540,gl.RGBA,gl.UNSIGNED_BYTE,data);
  return data;
 }
 function change(mode){
  const off=read(mode,false),on=read(mode,true),samples=[];
  for(let i=0;i<off.length;i+=4){
   samples.push((off[i]+off[i+1]+off[i+2]-on[i]-on[i+1]-on[i+2])/3);
  }
  return samples;
 }
 const near=change('near'),far=change('far');
 const mean=arr=>arr.reduce((s,x)=>s+x,0)/arr.length;
 const a=mean(near),b=mean(far);
 let xx=0,yy=0,xy=0;
 for(let i=0;i<near.length;i++){
  const x=near[i]-a,y=far[i]-b;
  xx+=x*x;yy+=y*y;xy+=x*y;
 }
 return {site,altitude,samples:near.length,near:a,far:b,correlation:xy/Math.sqrt(xx*yy),error:gl.getError()};
}
async function compareStand(site){
 const {RADIUS,scale,unit}=await import('/src/world.js');
 const {landingFrame,localDirection}=await import('/src/landing.js');
 const {projectMarker}=await import('/src/navigation.js');
 const {trees}=await import('/src/tree-mesh.js');
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 const enabled=document.querySelector('#vegetation'),density=document.querySelector('#vegetation-density');
 const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
 p.galleryPose({site,altitude:1800,pitch:Math.PI/2,yaw:0,light:'morning'});
 const {eye,forward:f,right:r,up,lens}=p.view(),frame=landingFrame(unit(eye));
 const roots=p.propInstances(440).filter(([k])=>trees.includes(k));
 function read(show,amount){
  enabled.checked=show;density.value=amount;p.redraw();
  const data=new Uint8Array(4*w*h);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
  return data;
 }
 const off=read(false,1),zero=read(true,0),half=read(true,.5),full=read(true,1);
 // Project 40 m squares onto the actual triangles, away from the boundary
 // of the sapling window. At this height there are no individual mesh draws.
 const squares=[];
 for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
  const x=i*40,y=j*40;
  const count=roots.filter(([,a,b])=>Math.abs(a-x)<20&&Math.abs(b-y)<20).length;
  const points=[];
  for(let u=-18;u<=18;u+=4)for(let v=-18;v<=18;v+=4)points.push(localDirection(frame,x+u,y+v));
  let response=0,partial=0,zeroError=0;
  p.terrainAt(points).forEach(({metres},k)=>{
   const [px,py]=projectMarker(scale(points[k],1+metres/RADIUS),{worldCamera:eye,f,r,up,lens},w,h);
   const index=4*(Math.floor(px)+(h-1-Math.floor(py))*w);
   for(let c=0;c<3;c++){
    const d=index+c;
    zeroError=Math.max(zeroError,Math.abs(off[d]-zero[d]));
    partial+=Math.abs(off[d]-half[d]);
    response+=Math.abs(off[d]-full[d]);
   }
  });
  squares.push({x,y,count,full:response/300,half:partial/300,zeroError});
 }
 const mean=f=>squares.reduce((sum,z)=>sum+f(z),0)/squares.length;
 const n=mean(z=>z.count),delta=mean(z=>z.full);
 const covariance=mean(z=>(z.count-n)*(z.full-delta));
 const correlation=covariance/Math.sqrt(mean(z=>(z.count-n)**2)*mean(z=>(z.full-delta)**2));
 return {site,squares,trees:roots.length,draws:p.stats().props.draws,delta,half:mean(z=>z.half),
  zeroError:Math.max(...squares.map(z=>z.zeroError)),correlation,error:gl.getError()};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 await page.evaluate(()=>{
  document.querySelector('#quality').value='high';
  document.querySelector('#weather').value='0';
 });
 for(const site of ['Temperate forest','Tropical forest']){
  const comparison=await page.evaluate(compareStand,site);
  results.push(comparison);
  const {squares,...summary}=comparison;
  console.log(summary);
  assert.equal(summary.error,0);
  assert.equal(summary.draws,0);
  assert.equal(summary.zeroError,0);
  await page.screenshot({path:dir+'/'+site.split(' ')[0]+'.png'});
  const blend=await page.evaluate(comparePasses,{site,altitude:9500});
  console.log(blend);
  results.push(blend);
  assert.equal(blend.error,0);
 }
 for(const [name,site,altitude,pitch] of [
  ['approach','Temperate forest',1000,.94],['slope','Temperate forest',100,.29],
  ['regional','Temperate forest',9500,1.3],['coast','Tropical forest',810,.59],
  ['warm','Tropical forest',165,.45],['desert','Desert',1000,.94]
 ]){
  const row=await page.evaluate(({site,altitude,pitch})=>{
   const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
   const meta=p.galleryPose({site,altitude,yaw:.63,pitch,light:'morning'}),times=[];
   const pixel=new Uint8Array(4);
   for(let i=0;i<8;i++){
    const start=performance.now();p.freezeAt(35);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    if(i)times.push(performance.now()-start);
   }
   return {meta,stats:p.stats(),view:p.view(),error:gl.getError(),times};
  },{site,altitude,pitch});
  results.push({name,...row});
  assert.equal(row.error,0);
  console.log(name,row.times.toSorted((a,b)=>a-b)[3],row.stats.props.instances);
  await page.screenshot({path:dir+'/'+name+'.png'});
 }
 if(process.env.PLANET_CLIPS==='1'){
  await mkdir(dir+'/descent',{recursive:true});
  await page.evaluate(()=>planetProbe.galleryPose({site:'Temperate forest',altitude:1800,yaw:.63,pitch:.94,light:'morning'}));
  let first;
  for(let i=0;i<96;i++){
   const {data,error}=await page.evaluate(i=>{
    const canvas=document.querySelector('#sky');
    const t=.5-.5*Math.cos(i*2*Math.PI/95);
    planetProbe.shiftTo(0,0,1800*Math.pow(1/9,t));
    return {data:canvas.toDataURL('image/png').split(',')[1],error:canvas.getContext('webgl2').getError()};
   },i);
   assert.equal(error,0);
   if(i===0)first=data;
   if(i===95)assert.ok(data===first,'reversed approach must return to the initial frame');
   await writeFile(dir+'/descent/'+i+'.png',Buffer.from(data,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
 for(const row of results.filter(r=>r.squares)){
  assert.ok(row.delta>1&&row.half>0&&row.half<row.delta,row.site+' density response');
  assert.ok(row.correlation>.45,row.site+' cover should track tree counts');
 }
 for(const row of results.filter(r=>r.samples)){
  assert.ok(row.correlation>.5,row.site+' canopy alignment across the terrain blend');
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),results,errors},null,2));
 await browser.close();
}
