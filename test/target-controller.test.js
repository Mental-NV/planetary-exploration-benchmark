import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';
import {RADIUS,fromGeo,unit} from '../src/world.js';

test('explicit ocean click hovers over the hit, sky clears it, coordinates restore it',async()=>{
 const {step,el,probe}=await controller();
 const click=(x,y)=>el('sky').dblclick({clientX:x,clientY:y});
 const error=d=>Math.hypot(...d.map((a,i)=>a-fromGeo(.31,.53)[i]))*RADIUS;
 click(640,360);
 assert.ok(error(probe.target())<.001);
 assert.match(el('status').textContent,/Ocean/);
 assert.equal(el('marker').hidden,false);
 const saved=el('coordinates').value;
 click(5,5);assert.equal(probe.target(),null);
 el('coordinates').value=saved;el('locate').click();
 assert.ok(error(probe.target())<.1);
 el('flight').click();step(1);step(26999);
 assert.equal(probe.nav().grounded,false);
 assert.ok(Math.abs(probe.eyeClearance()-2)<.01);
 assert.ok(Math.abs((Math.hypot(...probe.view().eye)-1)*RADIUS-2)<.01);
 assert.ok(error(unit(probe.view().eye))<.1);
});
