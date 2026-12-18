import test from 'node:test';
import assert from 'node:assert/strict';
import {controller} from '../tooling/controller-fixture.mjs';

test('adaptive resolution responds to slow frames, returns to preset and resets on quality change',async()=>{
 const {step,el,probe}=await controller();
 el('adaptive').checked=true;el('adaptive').change();
 for(let i=0;i<12;i++)step(33);
 assert.deepEqual(probe.stats().resolution,[1152,648]);
 el('quality').value='low';el('quality').change();
 assert.equal(probe.stats().bufferScale,1);
 for(let i=0;i<25;i++)step(33);
 assert.equal(probe.stats().bufferScale,.8);
 el('adaptive').checked=false;el('adaptive').change();
 assert.deepEqual(probe.stats().resolution,[819,460]);
});

test('fixed-buffer runs ignore display feedback and disable the switch',async()=>{
 const {step,el,probe}=await controller(undefined,'?qa&fixed1080=1');
 assert.equal(el('adaptive').disabled,true);
 el('adaptive').checked=true;
 for(let i=0;i<90;i++)step(33);
 assert.deepEqual(probe.stats().resolution,[1920,1080]);
 assert.equal(probe.stats().bufferScale,1);
});
