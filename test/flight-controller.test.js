import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';
import {routeDirection,descentTime} from '../src/flight.js';
import {landingFrame} from '../src/landing.js';
import {advanceGlobe,cameraLook,coordinateTarget,makeNavigation,move,orbitalPick,projectMarker} from '../src/navigation.js';
import {add,dot,flightAltitude,ORBIT_ALTITUDE,RADIUS,scale,unit} from '../src/world.js';

test('boosted diagonal flight preserves the great circle and heading through both poles',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 probe.galleryPose({site:[1,0,0],altitude:800000,yaw:-Math.PI/4,pitch:0});
 const press=key=>el('window').keydown({key,preventDefault(){}});
 press('p');press('shift');step(50);
 assert.ok(probe.nav().global);
 el('sky').wheel({deltaY:-1500,preventDefault(){}});
 press('w');press('d');
 let maxDrift=0,minY=1,maxY=-1;
 for(let i=0;i<300;i++){
  const {eye,forward,right}=step(50),[x,y,z]=unit(eye);
  const [dx,dy,dz]=unit(add(forward,right));
  maxDrift=Math.max(maxDrift,Math.abs(z),Math.hypot(dx+y,dy-x,dz));
  minY=Math.min(minY,y);maxY=Math.max(maxY,y);
 }
 assert.ok(minY<-.999&&maxY>.999);
 assert.ok(maxDrift<1e-10,'great circle deviation '+maxDrift);
});

test('auto exposure follows the current global eye across the terminator and respects manual lock',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 el('adapt').checked=true;
 probe.galleryPose({site:[1,0,0],altitude:50000,light:'dawn'});
 probe.shiftTo(0,0,50000,{yaw:Math.PI});
 el('sky').wheel({deltaY:-1500,preventDefault(){}});
 const press=key=>el('window').keydown({key,preventDefault(){}});
 press('p');press('shift');press('w');
 const sun=probe.environment().sun;
 for(let i=0;i<500;i++)step(50);
 assert.ok(probe.nav().global);
 assert.ok(dot(unit(probe.view().eye),sun)<-.35);
 assert.deepEqual(probe.environment().sun,sun);
 const automatic=probe.environment().exposure;
 assert.ok(automatic>1.65&&automatic<1.8,'night exposure '+automatic);
 press('p');step(50);
 assert.equal(probe.environment().exposure,automatic);
 el('adapt').checked=false;el('exposure').value='1.25';
 press('p');step(50);
 assert.equal(probe.environment().exposure,1.25);
});

test('both exact poles and an antipodal route have finite unit bases',()=>{
 for(const y of [1,-1]){
  const start=[0,y,0],target=[0,-y,0];
  for(let i=0;i<=100;i++){
   const {d,east,north}=landingFrame(routeDirection(start,target,i/100));
   for(const axis of [d,east,north])assert.ok(Math.abs(dot(axis,axis)-1)<1e-10);
   assert.ok(Math.abs(dot(d,north))<1e-10);
  }
 }
});

function samePose(a,b){
 const delta=k=>Math.hypot(...a[k].map((x,i)=>x-b[k][i]));
 assert.ok(delta('eye')*RADIUS<.01);
 for(const k of ['forward','right','up'])assert.ok(delta(k)<1e-6,k);
 assert.equal(a.lens,b.lens);
}

test('descent timing reaches the terrain guard before the mesh blend',()=>{
 for(const start of [18001,24000,155000,400000,ORBIT_ALTITUDE]){
  const guard=descentTime(start,2,18000),blend=descentTime(start,2,16000);
  assert.ok(0<guard&&guard<blend&&blend<1);
  for(const [t,h] of [[guard,18000],[blend,16000]]){
   const height=flightAltitude(start,2,t);
   assert.ok(height>=h&&height-h<.001);
  }
 }
});

test('real button round trip preserves eye and all axes, including pause and resume',async()=>{
 let prior;
 const changes=[];
 const {step,el,probe}=await controller(p=>{
  if(!p)return;
  const phase=p.nav().phase;
  if(prior&&prior.phase!=='idle'&&phase==='idle')changes.push([prior.view,p.view()]);
  prior={phase,view:p.view()};
 });
 for(const duration of [27000,23000]){
  el('flight').click();step(16);
  const view=step(9984);
  el('flight').click();samePose(view,step(3400));
  el('flight').click();samePose(view,step(0));
  step(duration-10000);
  assert.equal(probe.nav().phase,'idle');
  if(duration===27000)assert.ok(Math.abs(probe.eyeClearance()-2)<.01);
 }
 assert.equal(changes.length,2);
 for(const pair of changes)samePose(...pair);
});

test('drawing both sides of an endpoint consumes one simulation step',async()=>{
 let prior;
 const switches=[];
 const {el,probe,step}=await controller(p=>{
  if(!p)return;
  const phase=p.nav().phase;
  if(phase==='idle'&&prior&&prior.phase!=='idle')switches.push([prior.environment,p.environment()]);
  prior={phase,environment:p.environment()};
 });
 el('quality').value='low';
 el('solar-rate').value='900';
 el('weather').value='1';
 el('adapt').checked=true;
 // Let the wall clock advance while the first draw is being submitted.
 const now=performance.now;
 let offset=0;
 performance.now=()=>now()+offset++;
 for(const duration of [27000,23000]){
  el('flight').click();step(16);step(duration+500);
  assert.equal(probe.nav().phase,'idle');
 }
 assert.equal(switches.length,2);
 for(const [a,b] of switches)assert.deepEqual(a,b);
});

test('global flight keeps its radial height across relief and through automatic return',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 const origin=probe.galleryPose({site:'mountain',altitude:36000,pitch:.055,yaw:1.2});
 const press=key=>el('window').keydown({key,preventDefault(){}});
 assert.ok(origin.worldAltitude>37000);
 press('p');press('shift');
 const start=step(50);
 assert.ok(probe.nav().global);
 assert.ok(Math.abs(probe.nav().alt-origin.worldAltitude)<.01);
 assert.match(el('flight-data').textContent,/^Mean radius datum/);
 el('sky').wheel({deltaY:-1500,preventDefault(){}});
 press('w');
 for(let i=0;i<200;i++){
  const {eye}=step(50);
  assert.ok(Math.abs((Math.hypot(...eye)-1)*RADIUS-origin.worldAltitude)<.01);
 }
 const last=probe.view();
 assert.ok(dot(unit(start.eye),unit(last.eye))<.99);
 el('flight').click();
 samePose(last,step(0));
 assert.match(el('flight-data').textContent,/^Mean radius datum/);
});

test('descending from global flight converts the eye to clearance over the new mesh',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 probe.galleryPose({site:'mountain',altitude:24000,pitch:.17,yaw:1.3});
 const press=key=>el('window').keydown({key,preventDefault(){}});
 press('p');press('shift');step(50);
 assert.ok(probe.nav().global);
 press('control');
 for(let i=0;i<30&&probe.nav().global;i++){
  const before=probe.nav().alt;
  const {eye}=step(50);
  const expected=before*(1-.05*.28*2.3);
  assert.ok(Math.abs((Math.hypot(...eye)-1)*RADIUS-expected)<.01);
 }
 assert.ok(!probe.nav().global);
 assert.ok(probe.nav().alt<18000);
 assert.ok(Math.abs(probe.eyeClearance()-probe.nav().alt)<.01);
 assert.match(el('flight-data').textContent,/^Above surface/);
});

test('a vertical return prepares the new site early and respects a changed quality',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 probe.galleryPose({site:'sea',altitude:44000,pitch:.4,yaw:1.55});
 probe.shiftTo(26000,-3500,44000);
 const press=key=>el('window').keydown({key,preventDefault(){}});
 press('p');press('shift');step(50);
 el('window').keyup({key:'shift'});
 const initial=unit(probe.view().eye);
 press('control');step(50);
 assert.ok(probe.nav().global);
 assert.equal(probe.stats().terrain.lastBuild.tier,'low');
 el('quality').value='medium';step(50);
 assert.equal(probe.stats().terrain.lastBuild.tier,'medium');
 assert.ok(probe.nav().global);
 const prepared=probe.stats().terrain.lastBuild;
 for(let i=0;i<80&&probe.nav().global;i++)step(50);
 assert.ok(!probe.nav().global);
 assert.equal(probe.stats().terrain.lastBuild,prepared);
 assert.ok(RADIUS*Math.hypot(...unit(probe.view().eye).map((v,i)=>v-initial[i]))<.01);
 assert.ok(Math.abs(probe.eyeClearance()-probe.nav().alt)<.01);
});

test('a turn during boosted descent replaces the forecast and preserves the actual crossing pose',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 const yaw=.42,pitch=.29;
 probe.galleryPose({site:'sea',altitude:72000,yaw,pitch});
 const press=key=>el('window').keydown({key,preventDefault(){}});
 press('p');press('shift');step(50);
 assert.ok(probe.nav().global);
 let frame=landingFrame(unit(probe.view().eye)),alt=probe.nav().alt;
 const nav={...makeNavigation(),grounded:false,yaw,pitch};
 const keys=new Set(['shift','control','w']);
 press('control');press('w');
 const builds=new Set();
 for(let i=0;i<180&&probe.nav().global;i++){
  if(i===18){press('d');keys.add('d');}
  alt=move(nav,keys,.016,alt,true);
  frame=advanceGlobe(frame,nav,alt);
  const view=step(16);
  const expected={...cameraLook(frame,nav.yaw,nav.pitch),eye:scale(frame.d,1+alt/RADIUS),lens:.78};
  samePose(view,expected);
  builds.add(probe.stats().terrain.lastBuild);
 }
 assert.equal(builds.size,2);
 assert.ok(!builds.has(null));
 const {global,x,y}=probe.nav();
 assert.ok(!global);
 assert.ok(Math.hypot(x,y)>1,'entry uses the real eye offset from the forecast');
 assert.ok(Math.abs(probe.eyeClearance()-probe.nav().alt)<.01);
});

test('switching to orbit and descending again preserves the global flight pose',async()=>{
 for(const height of [23000,50000,110000,160000]){
  const {step,el,probe}=await controller();
  el('quality').value='low';
  probe.manualAt(height);
  for(const key of [' ','e'])el('window').keydown({key,preventDefault(){}});
  const flying=step(16);
  for(const key of [' ','e'])el('window').keyup({key});
  assert.ok(probe.nav().global);
  el('window').keydown({key:'o'});
  const orbit=probe.view();
  samePose(flying,orbit);
  assert.match(el('telemetry').textContent,/^ORBIT/);
  assert.match(el('flight-data').textContent,/^Mean radius datum/);
  el('flight').click();
  samePose(orbit,step(0));
  assert.match(el('flight-data').textContent,/^Mean radius datum/);
 }
});

test('a low orbit descent reaches the selected direction before the destination mesh appears',async()=>{
 const {step,el,probe}=await controller();
 el('quality').value='low';
 el('coordinates').value='7.642950, 108.116422';
 el('locate').click();
 const target=probe.target();
 const distance=()=>Math.hypot(...unit(probe.view().eye).map((v,i)=>v-target[i]))*RADIUS;
 probe.manualAt(23000);
 el('window').keydown({key:' ',preventDefault(){}});
 step(1);el('window').keyup({key:' '});
 el('window').keydown({key:'o'});
 assert.ok(distance()>1e6);
 el('flight').click();
 let elapsed=0;
 while(probe.nav().alt>=18000&&elapsed<27000){step(50);elapsed+=50;}
 assert.ok(probe.nav().alt>17000&&probe.nav().alt<18000);
 assert.ok(distance()<.01);
 assert.match(el('flight-data').textContent,/^Above surface/);
 step(27000-elapsed);
 assert.equal(probe.nav().phase,'idle');
 assert.ok(distance()<.01);
 assert.ok(Math.abs(probe.eyeClearance()-2)<.01);
});

for(const mode of ['walking','local flight','global flight']){
 test('pause freezes '+mode+' and resumes on the next simulation step',async()=>{
  async function run(pause){
   const {el,probe,step}=await controller();
   el('quality').value='low';
   el('solar-rate').value='900';
   if(mode==='walking')probe.walkTo(0,0);
   else probe.manualAt(mode==='local flight'?120:25000);
   const press=key=>el('window').keydown({key,preventDefault(){}});
   press('w');
   if(mode!=='walking'){press(' ');press('e');}
   for(let i=0;i<5;i++)step(16);
   assert.equal(probe.nav().global,mode==='global flight');
   const view=probe.view(),env=probe.environment();
   if(pause){
    press('p');
    for(let i=0;i<20;i++)samePose(view,step(50));
    assert.deepEqual(probe.environment(),env);
   }
   for(const key of ['w',' ','e'])el('window').keyup({key});
   if(pause){
    samePose(view,step(2000));
    press('p');
    samePose(view,probe.view());
   }
   const next=step(16);
   assert.notDeepEqual(next.eye,view.eye);
   return {next,env:probe.environment()};
  }
  const continuous=await run(false),resumed=await run(true);
  samePose(continuous.next,resumed.next);
  assert.deepEqual(resumed.env,continuous.env);
 });
}

test('focus loss releases held controls like keyup and ignores repeats until a fresh press',async()=>{
 async function run(target){
  const {el,probe,step}=await controller();
  el('quality').value='low';
  probe.manualAt(100);
  const held=['w','shift','e',' '];
  const press=(key,repeat=false)=>el('window').keydown({key,repeat,preventDefault(){}});
  const release=()=>{for(const key of held)el('window').keyup({key});};
  for(const key of held)press(key);
  step(50);
  const altitude=probe.nav().alt;
  assert.ok(altitude>100);
  if(target){
   el(target).blur();
   for(const key of held)press(key,true);
  }else release();
  for(let i=0;i<20;i++)step(50);
  assert.equal(probe.nav().alt,altitude);
  const released=probe.view();
  if(target)release();
  press(' ');
  const resumed=step(50);
  assert.ok(probe.nav().alt>altitude);
  return {released,resumed};
 }
 const reference=await run();
 for(const target of ['sky','window']){
  const {released,resumed}=await run(target);
  samePose(released,reference.released);
  samePose(resumed,reference.resumed);
 }
});

test('pause holds a pending terrain replacement and retries it on resume',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 probe.shiftTo(1400,0,100);
 assert.ok(probe.stats().terrain.pending);
 const view=probe.view();
 const toggle=()=>el('window').keydown({key:'p'});
 toggle();step(500);
 assert.equal(probe.lastSwap(),null);
 samePose(view,probe.view());
 toggle();step(16);
 assert.ok(probe.lastSwap());
 samePose(view,probe.view());
});

test('marker and click are inverse across aspect ratios and hide the far hemisphere',()=>{
 const v={worldCamera:[9,0,0],f:[-1,0,0],r:[0,0,-1],up:[0,1,0],lens:.44};
 for(const [w,h] of [[1280,720],[320,400],[960,600]]){
  const x=w/2+23,y=h/2-12;
  const p=orbitalPick(v.worldCamera,v.f,v.r,v.up,v.lens,x,y,w,h);
  const [u,b]=projectMarker(p,v,w,h);
  assert.ok(Math.hypot(u-x,b-y)<1e-6);
  assert.equal(projectMarker([-1,0,0],v,w,h),null);
 }
 for(const bad of ['','22,','91,1','4,181','4,NaN','a,b','0,0,0'])assert.equal(coordinateTarget(bad),null);
});
