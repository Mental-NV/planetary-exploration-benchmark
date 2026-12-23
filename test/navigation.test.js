import test from 'node:test';
import assert from 'node:assert/strict';
import {fromGeo,seedFromText,dot,RADIUS,scale,unit} from '../src/world.js';
import {localDirection,landingFrame,landingPoint,makeRing} from '../src/landing.js';
import {basinForSeed,watershedDirection,riverCenter,localWaterLevel} from '../src/inland-water.js';
import {meshHeight} from '../src/ground.js';
import {makeNavigation,move,cameraLook,projectMarker,orbitalPick,sphericalStep,rebaseHeading,relativeToWorld,worldToSite,terrainClearance,streamRadius,settleTerrainBias,streamRetryClearance} from '../src/navigation.js';
const seed=seedFromText('Aster');
const frame=landingFrame(landingPoint(fromGeo(.31,.53),seed));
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
 assert.ok(streamRadius(240)>1200 && streamRadius(240)<7600);
 assert.equal(streamRadius(500),7600);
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
