import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';
import {landingFrame} from '../src/landing.js';
import {RADIUS,fromGeo} from '../src/world.js';
import {makeNavigation,move,toggleContact,transportVelocity} from '../src/navigation.js';

test('Tab changes contact without snapping height or bank, descent can be cancelled',()=>{
 const n=makeNavigation();
 toggleContact(n,2);
 assert.equal(move(n,new Set(),.016,2),2);
 n.roll=.5;toggleContact(n,120);
 let h=move(n,new Set(),.016,120);
 assert.ok(h>115&&h<120);
 assert.equal(n.roll,.5);
 toggleContact(n,h);
 assert.equal(move(n,new Set(),.016,h),h);
 toggleContact(n,h);
 for(let i=0;i<500;i++)h=move(n,new Set(),.016,h);
 assert.equal(h,2);
 assert.ok(n.grounded&&n.roll<1e-5);
});
test('transporting velocity across either pole keeps moving along the same meridian',()=>{
 for(const sign of [-1,1]){
  const lat=sign*(Math.PI/2-.001),n={vx:0,vy:sign*300};
  transportVelocity(n,landingFrame(fromGeo(lat,0)),landingFrame(fromGeo(lat,Math.PI)));
  assert.ok(Math.abs(n.vy+sign*300)<1e-7&&Math.abs(n.vx)<1e-7);
 }
});
test('takeover keeps pose, weather, clock and light on both sides of each transfer',async()=>{
 const {el,probe,step}=await controller();
 el('quality').value='low';
 const press=key=>el('window').keydown({key});
 for(const t of [44,53,61.99,62,62.01,72,84.49,84.5,84.51,94,101,110,116]){
  const {view}=probe.tourSample(t),env=probe.environment();
  press('Escape');
  assert.deepEqual(probe.environment(),env);
  const after=probe.view();
  for(const key of ['eye','forward','right','up']){
   const delta=Math.hypot(...after[key].map((v,i)=>v-view[key][i]));
   assert.ok(key==='eye'?delta*RADIUS<.01:delta<1e-6,key+' at '+t);
  }
  assert.equal(view.lens,after.lens);
  if(t===62){
   assert.ok(probe.nav().global);
   press('p');step(16);
   assert.notDeepEqual(probe.view().eye,after.eye);
   assert.ok(probe.environment().weatherAmount<.01);
  }
 }
});
