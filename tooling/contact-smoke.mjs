import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {BIOMES} from '../src/biomes.js';
import {dot} from '../src/world.js';
import {landingFrame} from '../src/landing.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/contact';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];
function inspect({name,kind,azimuth,elevation}){
 const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
 const all=p.propInstances(50);
 const candidates=all.filter(r=>r[0]===kind&&r[4]>.85).sort((a,b)=>Math.hypot(a[1],a[2])-Math.hypot(b[1],b[2]));
 const chosen=candidates.find(r=>all.every(v=>v===r||v[0]==='grass'||Math.hypot(v[1]-r[1],v[2]-r[2])>2));
 if(!chosen)throw Error('Missing '+kind);
 const [,x,y,,size]=chosen;
 const overhead=name==='grass'||name==='rock';
 const back=name==='backlight';
 const altitude=overhead?3:2,yaw=back?azimuth:overhead?0:Math.PI;
 const pitch=back?-elevation:overhead?Math.PI/2:name==='roots'?.46:-.32;
 const look={yaw,pitch};
 const cx=back?x-3.45*Math.sin(yaw):x,cy=back?y-3.45*Math.cos(yaw):y+(overhead?0:name==='roots'?3.1:5);
 p.shiftTo(cx,cy,altitude,look);
 p.freezeAt(35);
 const view=p.view();
 const read=enabled=>{
  const a=new Uint8Array(4*960*960);
  const start=performance.now(),casters=p.shadows(enabled);
  gl.readPixels(480,60,960,960,gl.RGBA,gl.UNSIGNED_BYTE,a);
  return {a,time:performance.now()-start,casters};
 };
 const off=read(false),on=read(true),times=[];
 for(let i=0;i<8;i++)times.push(read(true).time);
 const middle=read(true);
 // Cross light-space snap boundaries and return to the same eye.
 p.shiftTo(cx+5,cy+4,altitude,look);
 p.shiftTo(cx,cy,altitude,look);
 const again=read(true);
 let count=0,sum=0,peak=0,rewind=0,steady=0;
 for(let j=0;j<on.a.length;j+=4){
  const i=j+1,delta=off.a[i]-on.a[i];
  if(delta>=4)count++;
  sum+=Math.max(0,delta);
  peak=Math.max(peak,delta);
  steady=Math.max(steady,Math.abs(middle.a[i]-on.a[i]));
  rewind=Math.max(rewind,Math.abs(again.a[i]-on.a[i]));
 }
 const wind=document.querySelector('#wind');
 wind.value='3';
 const moving=t=>{
  p.freezeAt(t);
  const cost=p.stats().propShadows;
  return {unlit:read(false).a,lit:read(true).a,cost};
 };
 const a=moving(35),b=moving(35.5),c=moving(35);
 let motion=0;
 for(let i=1;i<a.lit.length;i+=4){
  if(a.unlit[i]===b.unlit[i]&&Math.abs(a.lit[i]-b.lit[i])>=4)motion++;
 }
 // Restoring still air redraws the close tile once. Hold that state
 // for a second draw to check cache reuse.
 wind.value='0';p.freezeAt(35);p.freezeAt(35);
 return {chosen,size,view,env:p.environment(),stats:p.stats(),casters:on.casters,clearance:p.eyeClearance(),
  motion,shadowWork:b.cost,repeat:a.lit.every((v,i)=>c.lit[i]===v),
  count,peak,mean:sum/(960*960),rewind,steady,times,error:gl.getError(),cx,cy,altitude,look};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 for(const [name,site,kind] of [['grass','grass','grass'],['rock','grass','stone'],
  ['roots','temperate','broadleaf'],['crown','temperate','broadleaf'],['backlight','temperate','broadleaf']]){
  const {eye,sun}=await page.evaluate(site=>{
   for(const id of ['weather','wind','waves'])document.getElementById(id).value='0';
   planetProbe.galleryPose({site,altitude:2,yaw:0,pitch:.1,light:'morning'});
   return {eye:planetProbe.view().eye,sun:planetProbe.environment().sun};
  },BIOMES[site]);
  const basis=landingFrame(eye.map(v=>v/Math.hypot(...eye)));
  const azimuth=Math.atan2(dot(sun,basis.east),dot(sun,basis.north)),elevation=Math.asin(dot(sun,basis.d));
  const r=await page.evaluate(inspect,{name,kind,azimuth,elevation});
  results.push({name,site,...r});
  console.log(name,r.count,r.mean,r.peak,r.steady,r.rewind,r.motion,r.repeat,r.shadowWork,r.times.toSorted((a,b)=>a-b)[4]);
  await page.screenshot({path:dir+'/'+name+'.png'});
  assert.equal(r.error,0);
  assert.deepEqual(r.stats.resolution,[1920,1080]);
  assert.ok(Math.abs(r.clearance-r.altitude)<.01);
  assert.equal(r.steady,0);assert.equal(r.rewind,0);
  if(name==='grass'&&process.env.PLANET_CLIPS==='1'){
   await mkdir(dir+'/grass',{recursive:true});
   let first;
   for(let i=0;i<=96;i++){
    const {view,error,png}=await page.evaluate(i=>{
     document.querySelector('#wind').value='3';
     planetProbe.freezeAt(35+Math.min(i,96-i)/24);
     const canvas=document.querySelector('#sky');
     return {view:planetProbe.view(),error:canvas.getContext('webgl2').getError(),png:canvas.toDataURL().split(',')[1]};
    },i);
    assert.deepEqual(view,r.view);assert.equal(error,0);
    if(i===0)first=png;
    if(i===96)assert.ok(first===png);
    else await writeFile(dir+'/grass/'+i+'.png',Buffer.from(png,'base64'));
   }
  }
 }
 assert.deepEqual(errors,[]);
 for(const r of results){
  assert.ok(r.count>1000&&r.peak>8,r.name);
  assert.ok(r.repeat);
  assert.equal(r.stats.propShadows.draws,0);
  assert.ok(r.shadowWork.draws>0&&r.shadowWork.draws<=13);
  if(r.name==='grass')assert.ok(r.motion>1000,'grass shadows should follow wind');
 }
}finally{
 await writeFile(dir+'/contact.json',JSON.stringify({browser:browser.version(),results,errors},null,2));
 await browser.close();
}
