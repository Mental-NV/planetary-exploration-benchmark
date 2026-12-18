import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';
import {routeDirection} from '../src/flight.js';
import {landingFrame} from '../src/landing.js';
import {dot,RADIUS} from '../src/world.js';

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

import {coordinateTarget,projectMarker,orbitalPick} from '../src/navigation.js';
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
