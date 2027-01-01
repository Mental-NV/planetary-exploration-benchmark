import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {add,dot,scale,seedFromText} from '../src/world.js';
import {basinForSeed,riverCenter,riverHalfWidth,watershedDirection} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/wakes';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
const b=basinForSeed(seedFromText('Aster')),y=-38000;
const x=riverCenter(b,y)+riverHalfWidth(b,y)-16;
const frame=landingFrame(watershedDirection(b,x,y));
const flow=add(scale(b.east,riverCenter(b,y-1)-riverCenter(b,y+1)),scale(b.north,-2));
const yaw=Math.atan2(dot(flow,frame.east),dot(flow,frame.north));
function wake({rock,yaw}){
 const [,x,y,,size]=rock,h=28;
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 const toggle=document.querySelector('#vegetation');
 const density=document.querySelector('#vegetation-density');
 p.shiftTo(x,y,h,{yaw,pitch:Math.PI/2});
 const view=p.view(),scale=1080/(view.lens*h),r=Math.round(size*scale);
 const read=(enabled,t)=>{
  toggle.checked=enabled;
  p.freezeAt(t);
  const a=new Uint8Array(4*640*1080);
  gl.readPixels(640,0,640,1080,gl.RGBA,gl.UNSIGNED_BYTE,a);
  return a;
 };
 // Positive changes to the red channel isolate the white water. Ignore
 // the centre where the rock itself occludes the water in one image.
 const difference=t=>{
  const off=read(false,t),on=read(true,t);
  const values=new Float32Array(640*1080);
  for(let i=0;i<values.length;i++)values[i]=Math.max(0,on[4*i]-off[4*i]);
  return values;
 };
 const a=difference(35),next=difference(35.25),back=difference(35);
 const drift=[39,43].map(t=>{
  const later=difference(t);
  let sum=0,count=0;
  for(let j=r;j<3*r;j++)for(let i=-r;i<r;i++){
   const k=640*(540+j)+320+i;
   sum+=(later[k]-a[k])**2;count++;
  }
  return Math.sqrt(sum/count);
 });
 density.value='0';
 const hidden=difference(35).every(v=>v===0);
 density.value='1';
 const times=[[],[]];
 for(let i=0;i<12;i++)for(const enabled of [false,true]){
  const start=performance.now();
  read(enabled,35);
  times[Number(enabled)].push(performance.now()-start);
 }
 const medians=times.map(a=>a.sort((x,y)=>x-y)[6]);
 const mean=sign=>{
  let sum=0,count=0;
  for(let j=r;j<3*r;j++)for(let i=-r;i<r;i++){
   sum+=a[640*(540+sign*j)+320+i];count++;
  }
  return sum/count;
 };
 // GL rows increase toward the top of the image, i.e. downstream.
 const search=Math.ceil(scale*.8);
 let best=-Infinity,lag=0;
 for(let delta=-search;delta<=search;delta++){
  let product=0,aa=0,bb=0;
  for(let j=r+search;j<3*r;j+=2)for(let i=-r;i<r;i+=2){
   const k=640*(540+j)+320+i;
   const v=a[k],w=next[k+640*delta];
   product+=v*w;aa+=v*v;bb+=w*w;
  }
  const corr=product/Math.sqrt(aa*bb);
  if(corr>best){best=corr;lag=delta;}
 }
 return {rock,view,stats:p.stats(),clearance:p.eyeClearance(),up:mean(-1),down:mean(1),lag,hidden,drift,medians,
  speed:lag/(.25*scale),correlation:best,rewind:a.every((v,i)=>v===back[i]),error:gl.getError()};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 const rocks=await page.evaluate(({x,y})=>{
  document.querySelector('#weather').value='0';
  planetProbe.watershedScene('Reed',y,28,x);
  return planetProbe.propInstances(15).filter(r=>r[0]==='riverRock');
 },{x,y});
 assert.equal(rocks.length,2);
 for(const [index,rock] of rocks.entries()){
  const result=await page.evaluate(wake,{rock,yaw});
  results.push(result);
  const {up,down,lag,speed,correlation,rewind}=result;
  console.log({index,up,down,lag,speed,correlation,rewind});
  await page.screenshot({path:dir+'/rock-'+index+'.png'});
  assert.deepEqual(result.stats.resolution,[1920,1080]);
  assert.equal(result.error,0);assert.ok(Math.abs(result.clearance-28)<.01);
 }
 for(const r of results){
  assert.ok(r.down>5&&r.down>r.up+5);
  assert.ok(r.lag>0&&r.correlation>.5);
  assert.ok(r.rewind);
  assert.ok(r.hidden);
  assert.ok(r.drift.every(v=>v>1),'downstream wake pattern repeats');
 }
 if(process.env.PLANET_CLIPS==='1'){
  await mkdir(dir+'/rocks',{recursive:true});
  const pose=await page.evaluate(({yaw,rocks})=>{
   const mid=k=>(rocks[0][k]+rocks[1][k])/2;
   planetProbe.shiftTo(mid(1),mid(2),36,{yaw,pitch:Math.PI/2});
   return planetProbe.view();
  },{yaw,rocks});
  assert.ok(Math.hypot(rocks[0][1]-rocks[1][1],rocks[0][2]-rocks[1][2])<36*pose.lens*.8);
  let first;
  for(let i=0;i<=96;i++){
   const {png,view,error}=await page.evaluate(i=>{
    const c=document.querySelector('#sky');
    planetProbe.freezeAt(35+Math.min(i,96-i)/24);
    return {view:planetProbe.view(),error:c.getContext('webgl2').getError(),png:c.toDataURL('image/png').split(',')[1]};
   },i);
   assert.deepEqual(view,pose);assert.equal(error,0);
   if(i===0)first=png;
   if(i===96)assert.ok(first===png,'wake rewind');
   else await writeFile(dir+'/rocks/'+i+'.png',Buffer.from(png,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/wakes.json',JSON.stringify({browser:browser.version(),x,y,results,errors},null,2));
 await browser.close();
}
