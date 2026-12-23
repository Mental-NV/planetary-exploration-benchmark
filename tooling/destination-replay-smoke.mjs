// C2 in Chrome with a virtual flight clock. Inspect packed GPU instances,
// the rendered terrain and actual arrival after a change of approach.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {RADIUS,seedFromText,unit,dot,cross,fromGeo,scale,toGeo} from '../src/world.js';
import {landingFrame,localDirection,relief} from '../src/landing.js';
import {relativeToWorld,projectMarker} from '../src/navigation.js';
import {propBands} from '../src/surface-props.js';
import {basinForSeed,watershedDirection,riverCenter,riverHalfWidth,orbitalDatum} from '../src/inland-water.js';
import {findDestination,findMountainVista} from '../src/destinations.js';
import {sunAtHour} from '../src/tour.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/destination-replay';
await mkdir(dir,{recursive:true});
const seed=seedFromText('Aster'),start=fromGeo(.31,.53),sun=sunAtHour(12),night=scale(sun,-1);
const basin=basinForSeed(seed),station=basin.mouth+6500;
const bank=dx=>watershedDirection(basin,riverCenter(basin,station)+riverHalfWidth(basin,station)+dx,station);
const sites={
 ocean:start,forest:findDestination(start,sun,seed,'Temperate forest').direction,
 ledge:findMountainVista(start,sun,seed).direction,bank:bank(260),
 night:findDestination(night,night,seed,'Grassland').direction
};
const metres=(a,b)=>RADIUS*Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));

// Invert planetCells at the observed root. The interior jitter leaves
// enough distance to the cell edges to identify even 3 m grass cells.
function identities(arrival,origin){
 const result=new Map(),frame=landingFrame(arrival.point),datum=relief(frame.d,seed);
 for(const [kind,x,y,z,size,yaw,variation] of arrival.instances){
  const d=unit(relativeToWorld(frame,datum,x,y,z+.03));
  if(metres(origin,d)>100)continue;
  const {key,spacing}=Object.values(propBands).find(b=>b.kinds.includes(kind));
  const [lat,lon]=toGeo(d),step=spacing/RADIUS,row=Math.floor((lat+Math.PI/2)/step);
  const cols=Math.round(2*Math.PI*Math.cos((row+.5)*step-Math.PI/2)/step);
  const col=Math.floor((lon+Math.PI)*cols/(2*Math.PI)),id=[key,row,col].join('/');
  assert.ok(!result.has(id),id);
  result.set(id,{kind,size,variation,d,yaw});
 }
 return result;
}

const browser=await launchBrowser(),errors=[],runs=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
 await page.goto('http://127.0.0.1:4173/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
 await page.keyboard.press('h');
 await page.evaluate(()=>document.querySelector('#weather').value='0');
 const reseed=name=>page.evaluate(name=>{
  document.querySelector('#seed').value=name;
  document.querySelector('#regenerate').click();
  if(planetProbe.target())throw Error('Stale destination after reseed');
 },name);
 const selected=()=>page.evaluate(()=>{
  const marker=document.querySelector('#marker'),r=marker.getBoundingClientRect();
  return {point:planetProbe.target(),summary:document.querySelector('#status').textContent,
   coordinates:document.querySelector('#coordinates').value,view:planetProbe.view(),
   marker:marker.hidden?null:[r.x+r.width/2,r.y+r.height/2]};
 });
 async function fly(down){
  await page.evaluate(()=>document.querySelector('#flight').click());
  if(down){
   // Advance past the first frame and its deferred worker launch. Drain
   // the real worker and idle callbacks before advancing the flight clock.
   await page.clock.fastForward(20);
   await page.clock.fastForward(20);
   for(let i=0;await page.evaluate(()=>planetProbe.stats().terrain.pending);i++){
    assert.ok(i<180,'terrain did not settle');
    await page.waitForTimeout(20);
    await page.clock.fastForward(50);
   }
  }
  await page.clock.fastForward(down?27000:23000);
  assert.equal(await page.evaluate(()=>planetProbe.nav().phase),'idle');
 }
 for(const [site,target] of Object.entries(sites)){
  const ocean=site==='ocean',width=ocean?1920:1600,height=ocean?1080:900;
  await page.setViewportSize({width,height});
  await reseed('Aster');
  if(!ocean){
   const [lat,lon]=toGeo(localDirection(landingFrame(target),73000,-39000));
   await page.mouse.move(800,450);
   await page.mouse.down();
   await page.mouse.move(800-(lon-.53)/.005,450+(lat-.31)/.005);
   await page.mouse.up();
   await page.mouse.wheel(0,-3500);
   await page.waitForFunction(()=>planetProbe.nav().alt===400000,null,{polling:50});
  }
  const {eye,forward,right,up,lens}=await page.evaluate(()=>planetProbe.view());
  const view={worldCamera:eye,f:forward,r:right,up,lens};
  const pin=d=>projectMarker(scale(d,1+orbitalDatum(d,basin)/RADIUS),view,width,height);
  const [x,y]=pin(target).map(Math.round);
  await page.mouse.dblclick(x,y);
  const first=await selected(),run={site,x,y,first};
  runs.push(run);
  const error=([a,b])=>Math.hypot(a-x,b-y)*1080/height;
  run.markerError=error(first.marker);run.pointError=error(pin(first.point));
  assert.ok(run.markerError<=1&&run.pointError<=1);
  if(site==='forest')assert.match(first.summary,/Temperate forest/);
  if(site==='ledge')assert.ok(relief(first.point,seed)>2000);
  if(site==='night')assert.ok(dot(first.point,sun)<0);
  if(ocean){
   assert.match(first.summary,/Ocean/);
   await page.mouse.dblclick(5,5);
   const miss=await selected();
   assert.equal(miss.point,null);assert.equal(miss.marker,null);
   await page.mouse.dblclick(x,y);
   assert.deepEqual((await selected()).point,first.point);
  }
  const frame=landingFrame(first.point);
  const points=Array.from({length:61},(_,i)=>site==='bank'?bank((i-30)*10):localDirection(frame,(i-30)*5,0));
  async function visit(name){
   await fly(true);
   const state=await page.evaluate(points=>{
    const instances=planetProbe.propInstances(101),profile=planetProbe.terrainAt(points);
    return {point:planetProbe.target(),nav:planetProbe.nav(),view:planetProbe.view(),env:planetProbe.environment(),
     clearance:planetProbe.eyeClearance(),stats:planetProbe.stats(),instances,profile,
     error:document.querySelector('#sky').getContext('webgl2').getError()};
   },points);
   run[name]=state;
   state.errorMetres=metres(first.point,unit(state.view.eye));
   assert.equal(state.error,0);
   assert.deepEqual(state.stats.resolution,[1920,1080]);
   assert.equal(state.stats.quality,'high');
   assert.equal(state.nav.grounded,!ocean);
   assert.ok(Math.abs(state.clearance-2)<.01&&state.errorMetres<5);
   if(ocean)assert.ok(Math.abs((Math.hypot(...state.view.eye)-1)*RADIUS-2)<.01);
   if(site==='night')assert.ok(dot(state.env.sun,state.point)<0);
   if(site==='bank'){
    const edge=state.profile.findIndex(p=>p.waterline>=0);
    assert.ok(edge>0&&edge<60);
    let hi=(edge-30)*10,lo=hi-10;
    for(let i=0;i<16;i++){
     const mid=(lo+hi)/2;
     const wet=await page.evaluate(d=>planetProbe.terrainAt([d])[0].waterline<0,bank(mid));
     if(wet)lo=mid;else hi=mid;
    }
    state.shore=(lo+hi)/2;
   }
   await page.screenshot({path:dir+'/'+site+'-'+name+'.png'});
   await fly(false);
   const returned=await selected();
   assert.deepEqual(returned.point,state.point);
   assert.equal(returned.coordinates,first.coordinates);
  }
  await visit('arrival');
  await reseed('Night');
  await reseed('Aster');
  await page.evaluate(text=>{
   document.querySelector('#coordinates').value=text;
   document.querySelector('#locate').click();
  },first.coordinates);
  run.reselected=await selected();
  assert.equal(run.reselected.summary,first.summary);
  await visit('replay');
  const a=identities(run.arrival,first.point),b=identities(run.replay,first.point);
  run.count=a.size;run.maxShift=0;
  assert.equal(b.size,a.size);
  if(!ocean)assert.ok(a.size>0);
  for(const [id,p] of a){
   const q=b.get(id);
   assert.ok(q&&q.kind===p.kind&&q.size===p.size&&q.variation===p.variation,id);
   assert.ok(Math.cos(q.yaw-p.yaw)>1-1e-10,id);
   run.maxShift=Math.max(run.maxShift,metres(p.d,q.d));
  }
  assert.ok(run.maxShift<.01);
  run.heightDelta=Math.max(...run.arrival.profile.map((p,i)=>Math.abs(p.metres-run.replay.profile[i].metres)));
  assert.ok(run.heightDelta<.05);
  if(site==='bank')assert.ok(Math.abs(run.arrival.shore-run.replay.shore)<.05);
  console.log(site,first.summary,run.replay.errorMetres,run.count,run.maxShift,run.heightDelta);
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/replays.json',JSON.stringify({browser:browser.version(),errors,runs}));
 await browser.close();
}
