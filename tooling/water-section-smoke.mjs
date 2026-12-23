// Observe the same physical section of bed, surface and dry bank from
// above and at grazing incidence. Keep sun, time and waves fixed.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {RADIUS,dot,seedFromText,fromGeo} from '../src/world.js';
import {basinForSeed,watershedDirection,riverCenter,riverHalfWidth,waterlineFor,localWaterLevel} from '../src/inland-water.js';
import {landingFrame,localDirection,relief} from '../src/landing.js';
import {cinematicPlan,solarViewHours,sunAtHour} from '../src/tour.js';

function sections(name){
 const seed=seedFromText(name),b=basinForSeed(seed),lake=b.secondary;
 const {sites,knots}=cinematicPlan(fromGeo(.31,.53),seed);
 const frame=landingFrame(sites.coast);
 const [,,,east,north]=knots.find(k=>k[0]===94);
 const offshore=Math.atan2(east,north);
 const shore=d=>waterlineFor(d,b,relief(d,seed));
 function zero(at,lo,hi){
  for(let i=0;i<36;i++){
   const mid=(lo+hi)/2;
   if(shore(at(mid))<0)lo=mid;else hi=mid;
  }
  return (lo+hi)/2;
 }
 const beach=t=>localDirection(frame,-Math.sin(offshore)*t,-Math.cos(offshore)*t);
 const station=b.mouth+6500;
 const channel=t=>watershedDirection(b,riverCenter(b,station)+riverHalfWidth(b,station)+t,station);
 const margin=t=>watershedDirection(lake,-t,0);
 return [['sea',beach,zero(beach,-Math.hypot(east,north),0)],['river',channel,0],['lake',margin,zero(margin,0,1.4*lake.width)]]
 .map(([kind,at,offset])=>{
  const site=at(offset),frame=landingFrame(site);
  const points=Array.from({length:145},(_,i)=>at(offset+i*.25-18));
  const heading=d=>Math.atan2(dot(frame.east,d),dot(frame.north,d));
  const hours=solarViewHours(site,.10);
  assert.ok(hours.dawn!==null&&hours.dusk!==null);
  // Look roughly along shore so neither end of the section is hidden.
  const side=h=>Math.abs(Math.sin(heading(sunAtHour(h))-heading(points[0])));
  const hour=Math.round(20*(side(hours.dawn)>side(hours.dusk)?hours.dawn:hours.dusk))/20;
  const sun=sunAtHour(hour),yaw=heading(sun),pitch=Math.asin(dot(sun,site));
  const profile=points.map(d=>{
   const bed=relief(d,seed),level=localWaterLevel(d,b);
   return {bed,level,line:waterlineFor(d,b,bed),surface:Math.max(bed,level)};
  });
  return {name,kind,site,points,hour,yaw,pitch,profile};
 });
}

const dir=process.env.PLANET_EVIDENCE??'evidence/water-sections';
const baseline=process.env.PLANET_COMPARE?JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8')):null;
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],results=[];

async function isolate(page){
 const replace=async(file,match,value)=>page.route('**/src/'+file,async route=>{
  const response=await route.fetch(),source=await response.text();
  assert.ok(source.includes(match));
  await route.fulfill({response,body:source.replace(match,value)});
 });
 await replace('cloud-compositor.js','vec4 cloud=cloudy?', 'outColor=texture(sceneColor,uv);return;vec4 cloud=cloudy?');
 await replace('ground.glsl','outColor=vec4(sceneOutput(c),coverage);',`
  if(windScale<.5)outColor=vec4(.5+.4*waterline,fres,ocean,coverage);
  else if(windScale<1.5)outColor=vec4(transmission.g,skyReflection.g*fres,glint.r*beam,coverage);
  else outColor=vec4(deposits.y,deposits.z,waterAlbedo(waterline,network,deposits,wNormal).g,coverage);`);
}
function sample({points,yaw,pitch,grazing,diagnostic,radius:R}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 const w=canvas.width,h=canvas.height;
 const d=grazing?42:0,x=-d*Math.sin(yaw),y=-d*Math.cos(yaw);
 const look={pitch:grazing?pitch:Math.PI/2,yaw};
 p.shiftTo(x,y,42,look);
 if(grazing)p.shiftTo(x,y,d*Math.tan(pitch)-p.nav().terrain,look);
 const view=p.view(),terrain=p.terrainAt(points);
 const samples=points.map((q,i)=>{
  const hit=q.map((v,k)=>v*(R+terrain[i].metres)-view.eye[k]*R);
  const component=axis=>axis.reduce((s,v,k)=>s+v*hit[k],0);
  const focal=h/(component(view.forward)*view.lens);
  const u=Math.floor(w*.5+component(view.right)*focal),v=Math.floor(h*.5+component(view.up)*focal);
  if(u<0||u>=w||v<0||v>=h)throw Error('Off-screen station '+i);
  return {u,v,...terrain[i],pixels:[]};
 });
 const data=new Uint8Array(4*w*h);
 // Wind selects the readout in the diagnostic shader. Waves and weather
 // are both off, so it cannot change the measured normals or sky.
 for(let pass=0;pass<(diagnostic?3:1);pass++){
  document.querySelector('#wind').value=String(pass);p.freezeAt(35);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
  for(const s of samples){
   const i=4*(s.v*w+s.u);
   s.pixels.push(...data.subarray(i,i+3));
  }
 }
 return {samples,view,env:p.environment(),stats:p.stats(),clearance:p.eyeClearance(),error:gl.getError(),
  png:diagnostic?null:canvas.toDataURL().split(',')[1]};
}
function summary(r,profile){
 const wet=r.samples.filter((v,i)=>profile[i].line<-.02);
 const average=k=>wet.reduce((n,v)=>n+v.pixels[k],0)/wet.length;
 const max=f=>Math.max(...r.samples.map(f));
 const wrong=r.samples.filter((s,i)=>Math.abs(profile[i].line)>.01&&(s.pixels[2]>127)!==(profile[i].line<0)).length;
 const changes=r.samples.flatMap(({pixels},i,a)=>i&&(a[i-1].pixels[2]>127)!==(pixels[2]>127)?[i]:[]);
 return {wet:wet.length,wrong,changes,mesh:max((s,i)=>Math.abs(s.waterline-profile[i].line)),
  gpu:max(s=>Math.abs(s.waterline-(s.pixels[0]/255-.5)/.4)),height:max((s,i)=>Math.abs(s.metres-profile[i].surface)),
  fres:average(1),bed:average(3),sky:average(4),glint:Math.max(...r.samples.filter(s=>s.pixels[2]>127).map(s=>s.pixels[5])),
  channel:average(6),silt:average(7),green:average(8)};
}
function color(samples,side){
 // Compare the two shoulders of the reflection away from the disc.
 const band=samples.filter(s=>side*s.waterline>.01&&side*s.waterline<.18&&Math.abs(s.u-960)>80);
 assert.ok(band.length>0);
 const mean=k=>band.reduce((n,s)=>n+s.pixels[k],0)/band.length;
 return {count:band.length,warmth:mean(0)-mean(2),green:mean(1)};
}
async function crossBank(page,{kind,yaw,pitch}){
 // Move sideways through the reflected light with ordinary wind and waves.
 await mkdir(dir+'/'+kind,{recursive:true});
 const frames=[];
 for(let i=0;i<96;i++){
  const step=Math.min(i,95-i);
  const {png,...frame}=await page.evaluate(({yaw,pitch,step})=>{
   const p=planetProbe,canvas=document.querySelector('#sky');
   document.querySelector('#wind').value='1';
   document.querySelector('#waves').value='1';
   document.querySelector('#weather').value='.38';
   const side=4*Math.cos(step*Math.PI/47);
   const x=-42*Math.sin(yaw)+side*Math.cos(yaw),y=-42*Math.cos(yaw)-side*Math.sin(yaw);
   p.shiftTo(x,y,4,{yaw,pitch});
   p.freezeAt(35+step/24);
   return {view:p.view(),env:p.environment(),clearance:p.eyeClearance(),error:canvas.getContext('webgl2').getError(),
    png:canvas.toDataURL().split(',')[1]};
  },{yaw,pitch,step});
  assert.equal(frame.error,0);assert.ok(Math.abs(frame.clearance-4)<.01);
  const bytes=Buffer.from(png,'base64');
  if(i>=48)assert.ok(bytes.equals(await readFile(dir+'/'+kind+'/'+step+'.png')),kind+' rewind '+i);
  await writeFile(dir+'/'+kind+'/'+i+'.png',bytes);
  frames.push(frame);
 }
 return frames;
}
try{
 const cases=['Aster','Voyager','Night'].flatMap(sections);
 for(const diagnostic of [false,true]){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  if(diagnostic)await isolate(page);
  await page.goto(demoURL+'?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
  await page.keyboard.press('h');
  for(const section of cases){
   const {name,kind,site,hour,profile}=section;
   await page.evaluate(({name,site,hour,diagnostic})=>{
    document.querySelector('#seed').value=name;document.querySelector('#regenerate').click();
    for(const id of ['weather','waves','wind'])document.getElementById(id).value='0';
    document.querySelector('#adapt').checked=false;
    document.querySelector('#vegetation').checked=!diagnostic;
    planetProbe.galleryPose({site,altitude:42,pitch:Math.PI/2});
    const slider=document.querySelector('#solar');
    slider.value=hour;slider.dispatchEvent(new Event('input'));
   },{name,site,hour,diagnostic});
   const pair={name,kind,hour,diagnostic,site,profile};
   results.push(pair);
   for(const angle of ['above','grazing']){
    const {png,...r}=await page.evaluate(sample,{...section,radius:RADIUS,grazing:angle==='grazing',diagnostic});
    pair[angle]=r;
    assert.equal(r.error,0);assert.deepEqual(r.stats.resolution,[1920,1080]);
    assert.ok(r.clearance>=2);assert.equal(r.stats.quality,'high');
    assert.deepEqual(r.env.sun,pair.above.env.sun);
    if(png){
     await writeFile(dir+'/'+name+'-'+kind+'-'+angle+'.png',Buffer.from(png,'base64'));
     if(angle==='grazing'){
      const water=color(r.samples,-1),bank=color(r.samples,1);
      console.log(name,kind,'red minus blue',water.warmth.toFixed(1),bank.warmth.toFixed(1));
      if(!process.env.PLANET_RECORD)assert.ok(water.warmth>0&&bank.warmth>0);
      if(baseline){
       const prior=baseline.results.find(v=>v.name===name&&v.kind===kind&&!v.diagnostic);
       assert.deepEqual(r.view,prior.grazing.view);
       assert.deepEqual(r.env,prior.grazing.env);
       const old=color(prior.grazing.samples,1);
       assert.ok(Math.abs(water.warmth-bank.warmth)<Math.abs(water.warmth-old.warmth));
      }
      if(name==='Aster'&&process.env.PLANET_CLIPS==='1')pair.motion=await crossBank(page,section);
     }
    }else{
     const normal=results.find(v=>v.name===name&&v.kind===kind&&!v.diagnostic)[angle];
     assert.deepEqual(r.view,normal.view);
     const s=r.summary=summary(r,profile);
     assert.ok(s.wet>50&&s.wrong===0&&s.changes.length===1&&Math.abs(s.changes[0]-72)<=1);
     assert.ok(s.mesh<.025&&s.height<.025&&s.gpu<.02);
     assert.equal(s.channel,kind==='river'?255:0);
     if(angle==='above')assert.ok(s.fres<8&&s.glint===0);
     else{
      assert.ok(s.fres>140&&s.sky>80&&s.bed<pair.above.summary.bed);
      if(kind!=='river')assert.ok(s.glint>200);
     }
    }
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({results,errors,browser:browser.version()},null,2));
 await browser.close();
}
