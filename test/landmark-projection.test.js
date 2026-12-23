import test from 'node:test';
import assert from 'node:assert/strict';
import {project,sightline,landmarks} from '../tooling/landmark-projection.mjs';
import {RADIUS,seedFromText} from '../src/world.js';

const view={eye:[0,0,2],forward:[0,0,-1],right:[1,0,0],up:[0,1,0],lens:1};
test('landmark tracks include the four-pixel limit and exclude unresolved and offscreen centres',()=>{
 const size=[1920,1080],width=RADIUS/270;
 const map=(point,w=width)=>project({point,width:w},view,size);
 assert.deepEqual(map([0,0,1]),[960,540,4]);
 assert.equal(map([0,0,1],width-.01),null);
 assert.equal(map([0,0,3]),null);
 assert.equal(map([1,0,1],width*2),null);
 assert.deepEqual(map([0,.25,1],width*2).slice(0,2),[960,270]);
 for(const seed of ['Aster','Voyager','Night','123']){
  const anchors=landmarks(seedFromText(seed));
  assert.deepEqual(anchors.map(a=>a.name),['mouth','bend','ridge']);
  assert.ok(anchors[2].drop>0);
 }
});
test('depth and cloud classifications remain independent at grazing angles and in orbit',()=>{
 const check=(depth,cloud=0)=>sightline({clear:{depth,cloud:0},partly:{depth,cloud},expected:5400},view,1080);
 assert.deepEqual(check(5390),{depth:'aligned',cloud:'open',tolerance:10});
 assert.equal(check(5389).depth,'nearer');
 assert.equal(check(5411).depth,'farther');
 assert.equal(check(null).depth,'orbital');
 assert.equal(check(null,229).cloud,'thin');
 assert.equal(check(5300,230).cloud,'opaque');
 assert.throws(()=>sightline({clear:{depth:1,cloud:0},partly:{depth:2,cloud:0}},view,1080));
});
