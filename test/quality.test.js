import test from 'node:test';
import assert from 'node:assert/strict';
import {PRESETS,resolution,percentile} from '../src/quality.js';

test('quality presets change both render resolution and ray samples',()=>{
 assert.deepEqual(resolution(1920,1080,1,PRESETS.high),[1920,1080]);
 assert.deepEqual(resolution(1920,1080,1,PRESETS.low),[1228,691]);
 assert.ok(PRESETS.low.cloud<PRESETS.high.cloud && PRESETS.high.air<PRESETS.ultra.air);
});
test('large density and zero dimensions stay bounded',()=>{
 assert.deepEqual(resolution(7680,4320,3,PRESETS.ultra),[2560,1440]);
 assert.deepEqual(resolution(0,0,1,PRESETS.low),[1,1]);
 assert.equal(percentile([100,16,30,12,17],.5),17);
 assert.equal(percentile([],0.5),null);
});

import {adaptiveResolution} from '../src/quality.js';

test('adaptive buffer waits for sustained headroom and bounds repeated changes',()=>{
 const scale=adaptiveResolution();
 for(let i=0;i<11;i++)assert.equal(scale.sample(33),1);
 assert.equal(scale.sample(33),.9);
 for(let i=0;i<140;i++)assert.equal(scale.sample(20),.9);
 for(let i=0;i<119;i++)assert.equal(scale.sample(16.7),.9);
 assert.equal(scale.sample(16.7),1);
 for(let i=0;i<240;i++)scale.sample(30);
 assert.equal(scale.sample(500),.6);
 scale.reset();
 assert.equal(scale.sample(0),1);
});
