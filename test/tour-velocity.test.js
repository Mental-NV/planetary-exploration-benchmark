import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';
import {makeNavigation,move,needsMotion} from '../src/navigation.js';

test('coasting gives the same displacement and attitude across frame rates',()=>{
 function simulate(ticks){
  const nav={...makeNavigation(),grounded:false,vx:72,vy:-45,climb:50,spin:.2,pitchRate:.1,rollRate:-.4};
  let altitude=320;
  for(let i=0;i<ticks;i++)altitude=move(nav,new Set(),.05/ticks,altitude);
  return {...nav,altitude};
 }
 const single=simulate(1),many=simulate(10);
 for(const field of ['x','y','vx','vy','pitch','roll','yaw','altitude'])
  assert.ok(Math.abs(single[field]-many[field])<1e-10,field);
 for(const field of ['pitchRate','rollRate']){
  const nav={...makeNavigation(),grounded:false,[field]:.25};
  assert.ok(needsMotion(nav));
  for(let i=0;i<100;i++)move(nav,new Set(),.016,100);
  assert.ok(!needsMotion(nav));
 }
});

test('a live tour without a worker stages each site once and releases the last one',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 el('tour').click();
 let elapsed=0,previous;
 for(const [prepare,visit] of [[.1,53],[59.1,72],[82.1,94]]){
  step((prepare-elapsed)*1000);
  const {lastBuild,pending,bytes}=probe.stats().terrain;
  assert.ok(lastBuild&&!pending&&bytes>0);
  assert.notEqual(lastBuild,previous);
  step((visit-prepare)*1000);
  assert.equal(probe.stats().terrain.lastBuild,lastBuild);
  assert.ok(probe.stats().ground.triangles>0);
  previous=lastBuild;
  elapsed=visit;
 }
 step(23000);
 assert.equal(probe.stats().terrain.bytes,0);
 assert.match(el('telemetry').textContent,/^ORBIT/);
});

test('tour takeover preserves angular motion below the clouds, in transit and during the final roll',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 const press=key=>el('window').keydown({key,preventDefault(){}});
 // Compare incoming and outgoing world-space basis rates over one
 // millisecond. Exponential braking at 12/s permits about 0.6% loss.
 for(const t of [14.5,37,44,51,60.5,62.01,70.5,73.75,83.5,84.5,91,95.3,100.2,103,110,112.5]){
  const prior=probe.tourSample(t-.001).view;
  const before=probe.tourSample(t).view;
  press('Escape');
  const manual=probe.view();
  press('p');
  const next=step(1);
  for(const key of ['forward','right','up']){
   const incoming=before[key].map((v,i)=>1000*(v-prior[key][i]));
   const outgoing=next[key].map((v,i)=>1000*(v-manual[key][i]));
   const error=Math.hypot(...incoming.map((v,i)=>v-outgoing[i]));
   assert.ok(error<.002+.015*Math.hypot(...incoming),JSON.stringify({t,key,error,incoming,outgoing}));
  }
 }
});
