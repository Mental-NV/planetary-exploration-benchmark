import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo,seedFromText,dot,RADIUS,scale,unit,cross} from '../src/world.js';
import {localDirection,landingFrame,landingPoint,makeRing} from '../src/landing.js';
import {basinForSeed,watershedDirection,riverCenter,forkCenter,riverHalfWidth,localWaterLevel,orbitalDatum} from '../src/inland-water.js';
import {meshHeight} from '../src/ground.js';
import {advanceGlobe,forecastEntry,GLOBAL_EXIT,makeNavigation,move,cameraLook,projectMarker,orbitalPick,sphericalStep,rebaseHeading,relativeToWorld,worldToSite,terrainClearance,streamRadius,settleTerrainBias,streamRetryClearance} from '../src/navigation.js';
const seed=seedFromText('Aster');
const frame=landingFrame(landingPoint(fromGeo(.31,.53),seed));
test('descent forecasts account for coast, polar turns and raised terrain without moving the pilot',()=>{
 for(const keys of [['control'],['control','arrowup'],['control','d','w','shift']]){
  const controls=new Set(keys),start=landingFrame([0,1,0]);
  const nav={...makeNavigation(),grounded:false,yaw:.7,vx:-1200,vy:130,spin:.4,speedScale:2};
  const initial={...nav};
  const forecast=forecastEntry(start,nav,controls,104000,()=>4500);
  assert.deepEqual(nav,initial);
  let actual=start,h=104000;
  for(let i=0;i<500&&h>=GLOBAL_EXIT+4500;i++){
   h=move(nav,controls,1/60,h,true);
   actual=advanceGlobe(actual,nav,h);
  }
  assert.ok(h<GLOBAL_EXIT+4500);
  const miss=RADIUS*Math.hypot(...actual.d.map((v,i)=>v-forecast.d[i]));
  assert.ok(miss<streamRadius(GLOBAL_EXIT)/4,'miss '+miss);
 }
});
test('a grazing ray can hit the raised tributary before the sea-level ray reaches dry land',()=>{
 const b=basinForSeed(seedFromText('Night'));
 const center=y=>watershedDirection(b,forkCenter(b,y),y);
 const eye=scale(center(-30700),1+3000/RADIUS);
 for(let y=-26000;y<=-23500;y+=100){
  const d=center(y),level=localWaterLevel(d,b);
  assert.ok(level>0);
  const p=scale(d,1+level/RADIUS);
  const ray=unit(p.map((v,i)=>v-eye[i]));
  const hit=orbitalPick(eye,ray,b.east,b.north,.78,960,540,1920,1080,b);
  assert.ok(Math.abs(localWaterLevel(hit,b)-level)<.01,'station '+y);
  assert.ok(RADIUS*Math.hypot(...hit.map((v,i)=>v-d[i]))<.01);
 }
});
test('ground movement uses normalized speed and retains two-meter eye height',()=>{
 const nav=makeNavigation();
 assert.equal(move(nav,new Set(['w','d']),1,2),2);
 assert.ok(Math.abs(Math.hypot(nav.vx,nav.vy)-4.7*(1-Math.exp(-12)))<1e-8);
 assert.ok(Math.abs(Math.hypot(nav.x,nav.y)-4.7*(1-(1-Math.exp(-12))/12))<1e-8);
 nav.x=12000;nav.y=12000;nav.yaw=0;
 move(nav,new Set(['w','d']),1,2);
 assert.ok(nav.x>12000&&nav.y>12000,'keep moving during delayed replacement');
});
test('free flight rises, descends without crossing ground, and returns to walking',()=>{
 const nav=makeNavigation();
 assert.equal(move(nav,new Set([' ']),1,2),7);
 assert.equal(nav.grounded,false);
 assert.equal(move(nav,new Set(['control']),3,7),2);
 assert.equal(nav.grounded,true);
});
test('local camera orientation is normalized and orthogonal',()=>{
 for(const yaw of [0,Math.PI,4,11])for(const pitch of [-1.52,0,.07,1.52]){
  const {forward,right,up}=cameraLook(frame,yaw,pitch,.32);
  for(const a of [forward,right,up]) assert.ok(Math.abs(dot(a,a)-1)<1e-9);
  for(const [a,b] of [[forward,right],[forward,up],[right,up]])assert.ok(Math.abs(dot(a,b))<1e-9);
 }
});
test('navigation mesh height is continuous at the first six geometric stitches',()=>{
 const rings=Array.from({length:7},(_,l)=>makeRing(frame,seedFromText('Aster'),l,7));
 assert.ok(Math.abs(meshHeight(rings,0,0))<1e-7);
 for(let l=0;l<6;l++){
  const edge=8*2**l;
  for(const y of [-.9,-.51,0,.21,.9].map(v=>v*edge)){
   assert.ok(Math.abs(meshHeight(rings,edge-1e-5,y)-meshHeight(rings,edge+1e-5,y))<1e-4);
  }
 }
});

test('orbital destination picking intersects the visible sphere and rejects sky',()=>{
 const pick=(x,y)=>orbitalPick([9,0,0],[-1,0,0],[0,0,-1],[0,1,0],.44,x,y,960,600);
 assert.deepEqual(pick(480,300),[1,0,0]);
 assert.equal(pick(949,300),null);
 assert.ok(pick(520,260)[1]>0);
});

test('global flight advances around the sphere without a pole singularity',()=>{
 const start=landingFrame(fromGeo(Math.PI/2-.0001,.53));
 const d=sphericalStep(start,0,-2000,24000);
 assert.ok(d[1]>.99);
 const expected=2000/(RADIUS+24000);
 assert.ok(Math.abs(Math.acos(dot(start.d,d))-expected)<1e-8);
 assert.ok(Number.isFinite(rebaseHeading(start,landingFrame(d),0)));
});

test('rebasing a landing frame preserves world pose to sub-millimeter precision',()=>{
 const old=landingFrame(fromGeo(.31,.53)),next=landingFrame(sphericalStep(old,8430,10,60));
 const eye=relativeToWorld(old,187,8434,17,60);
 const round=relativeToWorld(next,192,...worldToSite(next,192,eye));
 assert.ok(Math.hypot(...round.map((x,i)=>x-eye[i]))<1e-5);
});

test('rebase correction preserves cruise pose but yields exact eye height at touchdown',()=>{
 assert.equal(terrainClearance(115,17),132);
 assert.equal(terrainClearance(30,-12),18);
 for(const correction of [-90,-12,0,9,90]){
  assert.equal(terrainClearance(2,correction),2);
  assert.ok(terrainClearance(6,correction)>=2);
  assert.ok(Math.abs(terrainClearance(2.0001,correction)-2)<.0002);
 }
});

test('low flight refreshes finer terrain before reaching the standard streaming boundary',()=>{
 assert.equal(streamRadius(2),96);
 assert.ok(streamRadius(8)<125);
 assert.ok(streamRadius(12)<250);
 for(let h=3;h<=30;h++)assert.ok(streamRadius(h)>streamRadius(h-1));
 assert.equal(streamRadius(30),1200);
 assert.equal(streamRadius(100),1200);
 assert.equal(streamRadius(120),1200);
 for(const h of [240,500,1000])assert.equal(streamRadius(h),1200);
 for(let h=1100;h<=2500;h+=100)assert.ok(streamRadius(h)>streamRadius(h-100));
 assert.equal(streamRadius(2500),7600);
});

test('near-ground streaming preserves a safe first-frame clearance, then settles at eye height',()=>{
 for(const delta of [-5,3]){
  assert.equal(terrainClearance(8,delta,8),8+delta);
  assert.equal(terrainClearance(2,delta,8),2);
  assert.ok(terrainClearance(4,delta,8)>=2);
 }
});

test('large terrain corrections relax by at most 2 m per simulated second',()=>{
 for(const b of [-20,20,.02,-.02,0]){
  const n=settleTerrainBias(b,.15);
  assert.ok(Math.abs(n-b)<=.30000001);
  assert.ok(Math.abs(n)<=Math.abs(b));
  if(b)assert.equal(Math.sign(n),Math.sign(b));
 }
 assert.equal(settleTerrainBias(-20,0),-20);
});
test('rejected terrain retries wait for the missing clearance, not just a one metre climb',()=>{
 assert.equal(streamRetryClearance(8,-12.5),22.6);
 assert.equal(streamRetryClearance(8,1.98),9);
});


test('oblique orbital picks intersect the same elevated lake and sloping river as the marker',()=>{
 const b=basinForSeed(seed);
 for(const y of [0,-30000,b.mouth+6500]){
  const target=watershedDirection(b,riverCenter(b,y),y),level=localWaterLevel(target,b);
  assert.ok(level>0);
  const frame=landingFrame(localDirection(landingFrame(target),100000,0));
  const camera=scale(frame.d,1+400000/RADIUS),r=frame.east,up=frame.north,f=scale(frame.d,-1);
  const view={worldCamera:camera,r,up,f,lens:.78};
  const [x,v]=projectMarker(scale(target,1+level/RADIUS),view,1920,1080);
  const hit=orbitalPick(camera,f,r,up,.78,x,v,1920,1080,b);
  assert.ok(Math.hypot(...unit(hit).map((n,i)=>n-target[i]))*RADIUS<.01);
  const pixel=projectMarker(scale(hit,1+localWaterLevel(hit,b)/RADIUS),view,1920,1080);
  assert.ok(Math.hypot(pixel[0]-x,pixel[1]-v)<.01);
 }
});

test('picking across raised banks keeps both dry and wet pins on the original ray',()=>{
 for(const name of ['Aster','Voyager','Night','123']){
  const primary=basinForSeed(seedFromText(name));
  for(const b of [primary,primary.secondary]){
   const y=-30000,edge=riverCenter(b,y)+riverHalfWidth(b,y);
   for(const alt of [23000,400000])for(const [offset,lens] of [[.52,.78],[.98,1.17]]){
    const d=watershedDirection(b,edge+alt*offset,y),r=unit(cross(b.north,d));
    const worldCamera=scale(d,1+alt/RADIUS),f=scale(d,-1),up=cross(d,r);
    const view={worldCamera,f,r,up,lens};
    let dry=0,wet=0;
    // Sample rays in image space via the mean sphere, independently of
    // the height refinement used to pick and display the pin.
    for(let dx=-1200;dx<=1200;dx+=5){
     const [x,v]=projectMarker(watershedDirection(b,edge+dx,y),view,1920,1080);
     const hit=orbitalPick(worldCamera,f,r,up,lens,x,v,1920,1080,primary);
     const h=orbitalDatum(hit,primary),water=localWaterLevel(hit,primary);
     if(water>0){wet++;assert.ok(Math.abs(water-h)<.001);}
     else if(h>0)dry++;
     const [a,c]=projectMarker(scale(hit,1+h/RADIUS),view,1920,1080);
     assert.ok(Math.hypot(a-x,c-v)<.1,`${name} ${b.id} at ${alt} m, ${dx} m from bank`);
    }
    assert.ok(wet>0&&dry>0);
   }
  }
 }
});
