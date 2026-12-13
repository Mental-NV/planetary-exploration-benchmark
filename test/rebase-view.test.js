import {test} from 'node:test';
import assert from 'node:assert/strict';
import {landingFrame} from '../src/landing.js';
import {fromGeo} from '../src/world.js';
import {cameraLook,rebaseView} from '../src/navigation.js';

test('rebasing preserves the world view basis for pitch, yaw and roll',()=>{
 for(const lat of [0,.31,1.56,-1.56]){
  const a=landingFrame(fromGeo(lat,3.1414)),b=landingFrame(fromGeo(lat-.0003,-3.1414));
  for(const look of [{yaw:1,pitch:0,roll:0},{yaw:1.55,pitch:.6,roll:-.7},{yaw:3.2,pitch:-1.52,roll:2.6}]){
   const old=cameraLook(a,look.yaw,look.pitch,look.roll);
   const p=rebaseView(a,b,look),next=cameraLook(b,p.yaw,p.pitch,p.roll);
   for(const axis of ['forward','right','up']){
    assert.ok(Math.hypot(...old[axis].map((x,i)=>x-next[axis][i]))<1e-12,JSON.stringify({axis,lat,look}));
   }
  }
 }
});

test('the world basis is still finite looking straight down',()=>{
 const a=landingFrame(fromGeo(.31,.53));
 const pose={yaw:1,pitch:Math.PI/2,roll:.6};
 const old=cameraLook(a,pose.yaw,pose.pitch,pose.roll),p=rebaseView(a,a,pose);
 const next=cameraLook(a,p.yaw,p.pitch,p.roll);
 for(const axis of ['forward','right','up']){
  assert.ok(Math.hypot(...old[axis].map((x,i)=>x-next[axis][i]))<1e-12,axis);
 }
});
