// Real-time input only. Log controller state and callback intervals separately
// from presentation measurements. Keep one tab and one selection per journey.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launchBrowser} from './headless-browser.mjs';
import {basinForSeed,riverCenter,riverHalfWidth,watershedDirection} from '../src/inland-water.js';
import {RADIUS,seedFromText,dot,unit,toGeo,fromGeo,add,scale,cross} from '../src/world.js';
import {identities} from './instance-identities.mjs';

const seed=process.env.PLANET_SEED??'Aster',quality=process.env.PLANET_QUALITY??'high';
const dir=process.env.PLANET_EVIDENCE??'evidence/landmark-'+seed;
const leg=Number(process.env.PLANET_LEG_METRES??50000);
const surveyRidge=process.env.PLANET_RIDGE==='1';
assert.ok(Number.isFinite(leg)&&leg>=2000);
const worldSeed=seedFromText(seed);
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],stops=[];
let page;
const metres=(a,b)=>RADIUS*Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
try{
 page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 if(surveyRidge||process.env.PLANET_VISIBILITY==='1'){
  const {observeJourney}=await import('./landmark-visibility.mjs');
  await observeJourney(page,worldSeed);
 }
 await page.goto('http://127.0.0.1:'+(process.env.PLANET_PORT??4173)+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 const flight=page.locator('#flight');
 async function stop(name){
  const state=await page.evaluate(()=>({time:performance.now(),nav:planetProbe.nav(),view:planetProbe.view(),
   stats:planetProbe.stats(),env:planetProbe.environment(),target:planetProbe.target(),clearance:planetProbe.eyeClearance(),
   status:document.querySelector('#status').textContent,error:document.querySelector('#sky').getContext('webgl2').getError()}));
  state.name=name;
  stops.push(state);
  console.log(seed,name,Math.round(state.time/1000),state.nav.alt.toFixed(2),state.clearance?.toFixed(3),state.status);
  assert.equal(state.error,0);
  await page.screenshot({path:dir+'/'+name+'.png'});
  return state;
 }
 await stop('startup');
 await page.locator('#seed').fill(seed);await page.locator('#regenerate').click();
 await page.locator('summary').first().click();
 await page.locator('#quality').selectOption(quality);
 await page.locator('#weather').selectOption(process.env.PLANET_WEATHER??'.38');
 await page.locator('summary').first().click();
 const b=basinForSeed(worldSeed),y=b.mouth+6500;
 const bank=station=>watershedDirection(b,riverCenter(b,station)+riverHalfWidth(b,station)+250,station);
 const [lat,lon]=toGeo(bank(y));
 const drag=async(x,y,steps=1)=>{
  await page.mouse.move(960,540);await page.mouse.down();
  await page.mouse.move(960+x,540+y,{steps});await page.mouse.up();
 };
 await drag((.53-lon)/.005,(lat-.31)/.005);
 await page.mouse.wheel(0,-3500);
 await page.waitForFunction(()=>planetProbe.nav().alt===400000);
 await page.mouse.dblclick(960,540);
 const pin=await stop('pin');
 assert.ok(pin.target&&metres(pin.target,bank(y))<10);
 assert.doesNotMatch(pin.status,/Ocean|Inland water/);
 assert.deepEqual(pin.stats.resolution,[1920,1080]);assert.equal(pin.stats.quality,quality);
 await page.evaluate(radius=>{
  const p=planetProbe,log=window.journey={phase:'descent',dryRidges:true,samples:[],swaps:[],frames:0,maxGap:0};
  p.streamTrace(true);
  let prevTime=performance.now(),last=0,swap=null;
  const distance=(a,b)=>2*radius*Math.asin(Math.min(1,.5*Math.hypot(...a.map((v,i)=>v-b[i]))));
  const observe=()=>{
   const now=performance.now(),gap=now-prevTime;
   prevTime=now;log.frames++;log.maxGap=Math.max(gap,log.maxGap);
   const nav=p.nav(),view=p.view(),clearance=p.eyeClearance();
   const pos=view.eye.map(v=>v/Math.hypot(...view.eye));
   if(log.origin)log.distance=distance(log.origin,pos);
   if(log.phase==='walk'&&(!nav.grounded||Math.abs(clearance-2)>.01))log.walkError={now,nav,clearance};
   if(clearance!==null&&clearance<1.99)log.penetration={now,nav,clearance};
   if(p.lastSwap()&&p.lastSwap()!==swap){
    swap=p.lastSwap();
    const jump=radius*Math.hypot(...swap.priorView.eye.map((n,i)=>n-swap.nextView.eye[i]));
    const timing=p.streamTrace().swaps.at(-1);
    log.swaps.push({now,jump,phase:log.phase,timing,...swap});
   }
   if(now-last>200||gap>100){
    last=now;
    const terrain=p.stats().terrain;
    log.samples.push({now,gap,phase:log.phase,distance:log.distance,nav,view,clearance,terrain,anchors:p.propsAnchors()});
   }
   requestAnimationFrame(observe);
  };
  requestAnimationFrame(observe);
 },RADIUS);
 const phase=(name,origin)=>page.evaluate(({name,origin})=>{
  journey.phase=name;journey.origin=origin;journey.distance=0;
  journey.refusals??=[];
  journey.refusals.push(...planetProbe.streamTrace().refusals);
  planetProbe.streamTrace(true);
 },{name,origin});
 const nearby=async(origin)=>{
  const observation=await page.evaluate(origin=>{
   const p=planetProbe,{x,y,geo}=p.nav();
   return {geo,instances:p.propInstances(Math.hypot(x,y)+160),terrain:p.terrainAt([origin])[0]};
  },origin);
  const roots=identities({...observation,point:fromGeo(...observation.geo)},origin,worldSeed,60);
  return {roots,terrain:observation.terrain};
 };
 const steer=async target=>{
  const {eye,right,forward}=await page.evaluate(()=>planetProbe.view());
  const d=unit(eye),tangent=v=>unit(add(v,scale(d,-dot(v,d))));
  const yaw=Math.atan2(dot(target,tangent(right)),dot(target,tangent(forward)));
  await drag(-yaw/.004,0,Math.ceil(Math.abs(yaw)*10)||1);
 };
 const travel=async(name,goal)=>{
  const origin=unit(await page.evaluate(()=>planetProbe.view().eye));
  await phase(name,origin);
  await page.keyboard.down('w');
  await page.waitForFunction(goal=>journey.distance>=goal||journey.walkError||journey.penetration,goal,{timeout:420000});
  await page.keyboard.up('w');
  await page.waitForTimeout(1000);
  const report=await page.evaluate(()=>({distance:journey.distance,swaps:journey.swaps.length,
   maxGap:journey.maxGap,walk:journey.walkError,collision:journey.penetration}));
  console.log(name,report);
  assert.ok(report.distance>=goal&&!report.walk&&!report.collision);
 };
 await flight.click();await page.keyboard.press('h');
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:55000});
 const landed=await stop('bank');
 assert.ok(landed.nav.grounded&&metres(unit(landed.view.eye),pin.target)<5);
 await page.mouse.move(960,540);await page.mouse.wheel(0,-1300);
 await page.waitForFunction(()=>planetProbe.nav().speedScale===6);
 await steer(bank(y+1000));
 await page.keyboard.down('Shift');
 await travel('walk',1000);
 await stop('upstream');
 await phase('lift');
 await page.keyboard.down('Space');
 await page.waitForFunction(()=>planetProbe.nav().alt>=99.5,null,{timeout:25000});
 await page.keyboard.up('Space');
 await steer(b.north);
 const start=await stop('airborne');
 const origin=unit(start.view.eye),out=await nearby(origin);
 await travel('outbound',leg);
 await stop('turn');
 await steer(origin);
 await travel('inbound',leg);
 await page.keyboard.up('Shift');
 const returned=await stop('back');
 const back=await nearby(origin);
 returned.revisit={error:metres(origin,unit(returned.view.eye)),roots:[out.roots.size,back.roots.size],
  terrain:[out.terrain,back.terrain]};
 console.log('revisit',returned.revisit);
 if(surveyRidge){
  // The valley flight can leave the crest behind a foreground slope.
  // After completing that route, cross the same ridge from both sides.
  const {landmarks,sightline}=await import('./landmark-projection.mjs');
  const ridge=landmarks(worldSeed).find(a=>a.name==='ridge');
  await phase('ridge lift');
  await page.keyboard.down('Shift');await page.keyboard.down('Space');
  await page.waitForFunction(()=>planetProbe.nav().alt>=220,null,{timeout:15000});
  await page.keyboard.up('Space');
  await steer(ridge.point);
  const distance=async()=>metres(unit((await page.evaluate(()=>planetProbe.view())).eye),unit(ridge.point));
  await travel('ridge approach',await distance()-3600);
  await page.keyboard.up('Shift');
  // Keep the crest in view as it passes from the far to the near rings.
  const {forward,eye}=await page.evaluate(()=>planetProbe.view());
  await drag(0,(.16+Math.asin(dot(forward,unit(eye))))/.004,6);
  for(const name of ['ridge near','ridge far']){
   await steer(ridge.point);
   await travel(name,await distance()-1100);
   const state=await stop(name.replace(' ','-'));
   assert.ok(metres(unit(state.view.eye),unit(ridge.point))<1200);
   const rows=await page.evaluate(name=>journey.sightings.filter(r=>r.phase===name),name);
   const aligned=rows.filter(({samples,view})=>{
    const sample=samples.find(s=>s.name==='ridge');
    if(!sample)return false;
    const {depth,cloud}=sightline(sample,view,1080);
    return depth==='aligned'&&cloud==='open';
   });
   console.log(name,'open ridge',aligned.length,'of',rows.length);
   assert.ok(aligned.length>0,'Missing open ridge from '+name);
   if(name==='ridge near')await travel('ridge crossing',await distance()+3500);
  }
 }
 await phase('ascent');
 await page.keyboard.press('h');await flight.click();
 await page.waitForFunction(()=>planetProbe.nav().phase==='idle',null,{timeout:55000});
 const end=await stop('orbit');
 assert.deepEqual(end.target,pin.target);
 assert.ok(end.nav.alt>49999999);
 const check=await page.evaluate(()=>({jumps:journey.swaps.map(s=>s.jump),collision:journey.penetration}));
 assert.ok(check.jumps.length>0&&Math.max(...check.jumps)<=.12&&!check.collision);
 assert.ok(returned.revisit.error<50);
 assert.equal(out.terrain.waterline>0,back.terrain.waterline>0);
 assert.equal(out.roots.size,back.roots.size);
 for(const [id,{kind,size,variation,d}] of out.roots){
  const other=back.roots.get(id);
  assert.ok(other&&metres(d,other.d)<.05,id);
  assert.deepEqual([kind,size,variation],[other.kind,other.size,other.variation],id);
 }
 assert.deepEqual(errors,[]);
}finally{
 const log=await page?.evaluate(()=>window.journey).catch(()=>null);
 await writeFile(dir+'/journey.json',JSON.stringify({seed,quality,leg,revision:process.env.PLANET_REVISION??'working-tree',
  browser:browser.version(),stops,log,errors}));
 await browser.close();
}
