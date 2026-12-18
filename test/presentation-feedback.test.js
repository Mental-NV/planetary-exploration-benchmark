import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzePresentationTrace} from '../tooling/presentation-feedback.mjs';

const markers=(direction,start,end,tid=5)=>['enter','exit'].map((name,i)=>({
 name:`aster:${direction}:${name}-terrain-blend`,ts:i?end:start,pid:3,tid,
}));
const feedback=(ts,seq,source=18,tid=5)=>({name:'AnimationFrame::Presentation',
 ts,pid:3,tid,args:{begin_frame_id:{sequence_number:seq,source_id:source}}});
const reporter=state=>({name:'PipelineReporter',ph:'b',ts:100,pid:3,tid:6,
 args:{frame_reporter:{frame_sequence:1,frame_source:18,state}}});
test('deduplicates renderer sequences without counting shared timestamps as distinct',()=>{
 const events=[...markers('descent',100,50000),...markers('ascent',60000,100000),
  feedback(50,40),feedback(50000,50),feedback(1000,123,18,999),feedback(1090,0),
  feedback(1100,1),feedback(900,1),feedback(900,2),feedback(10900,3),feedback(20900,1,19),
  feedback(61000,1),reporter('STATE_PRESENTED_ALL'),reporter('STATE_PRESENTED_PARTIAL')];
 const {descent,ascent}=analyzePresentationTrace({traceEvents:events});
 assert.equal(descent.feedbackEvents,6);
 assert.equal(descent.invalidFeedback,1);
 assert.equal(descent.duplicateSequenceEvents,1);
 assert.equal(descent.distinctBeginFrames,4);
 assert.equal(descent.distinctFeedbackTimestamps,3);
 assert.deepEqual(descent.beginFrameSources,[18,19]);
 assert.deepEqual(descent.feedbackTimeGaps,{medianMs:10,p95Ms:10,maxMs:10});
 assert.deepEqual(descent.reporterStateCombinations,{'STATE_PRESENTED_ALL+STATE_PRESENTED_PARTIAL':1,unmatched:3});
 assert.equal(ascent.distinctBeginFrames,1);
 assert.equal(ascent.feedbackTimeGaps.medianMs,null);
});
test('rejects missing or cross-renderer markers',()=>{
 assert.throws(()=>analyzePresentationTrace({traceEvents:[]}),/Expected one/);
 assert.throws(()=>analyzePresentationTrace({traceEvents:[...markers('descent',100,200),...markers('ascent',300,400,6)]}),/ordered renderer thread/);
});
