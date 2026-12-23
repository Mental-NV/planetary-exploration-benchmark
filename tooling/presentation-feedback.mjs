// Analyze Chromium compositor feedback, not displayed canvas images.
const enter = direction => `aster:${direction}:enter-terrain-blend`;
const exit = direction => `aster:${direction}:exit-terrain-blend`;
const sameThread = (a,b) => a.pid === b.pid && a.tid === b.tid;
const frameKey = (source,sequence) =>
 Number.isSafeInteger(source) && source >= 0 && Number.isSafeInteger(sequence) && sequence > 0
  ? `${source}:${sequence}` : null;
function oneMarker(events,name){
 const matches=events.filter(e=>e.name===name && Number.isFinite(e.ts));
 if(matches.length!==1)throw Error(`Expected one ${name} marker, got ${matches.length}`);
 return matches[0];
}
function gapStats(timestamps){
 const sorted=[...timestamps].sort((a,b)=>a-b);
 const gaps=sorted.slice(1).map((t,i)=>(t-sorted[i])/1000).sort((a,b)=>a-b);
 const pct=p=>gaps.length?gaps[Math.ceil(p*gaps.length)-1]:null;
 const over=ms=>gaps.filter(x=>x>ms).length;
 return {medianMs:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99),maxMs:pct(1),
  over33ms:over(33.3),over50ms:over(50),over100ms:over(100)};
}

export function analyzePresentationTrace({traceEvents:events},wholePhase=false){
 if(!Array.isArray(events))throw TypeError('Expected Chrome traceEvents');
 const directions=['descent','ascent'];
 const windows=directions.map(direction=>({direction,
  start:oneMarker(events,wholePhase?'aster:'+direction+':start':enter(direction)),
  end:oneMarker(events,wholePhase?'aster:'+direction+':end':exit(direction))}));
 if(windows.some(({start,end})=>!sameThread(start,end)||start.ts>=end.ts)||
  !sameThread(windows[0].start,windows[1].start)||windows[0].end.ts>=windows[1].start.ts)
  throw Error('Flight markers do not describe one ordered renderer thread');
 const renderer=windows[0].start;
 const feedback=events.filter(e=>e.name==='AnimationFrame::Presentation' && sameThread(e,renderer) && Number.isFinite(e.ts));
 const states=new Map();
 for(const e of events){
  const f=e.args?.frame_reporter;
  if(e.name!=='PipelineReporter'||e.ph!=='b'||e.pid!==renderer.pid||!f||typeof f.state!=='string')continue;
  for(const window of windows)if(e.ts>=window.start.ts&&e.ts<window.end.ts){
   const counts=window.reports??={};
   counts[f.state]=(counts[f.state]??0)+1;
  }
  const key=frameKey(f.frame_source,f.frame_sequence);
  if(!key)continue;
  if(!states.has(key))states.set(key,new Set());
  states.get(key).add(f.state);
 }
 return Object.fromEntries(windows.map(({direction,start,end,reports})=>{
  const inWindow=feedback.filter(e=>e.ts>=start.ts&&e.ts<end.ts).sort((a,b)=>a.ts-b.ts);
  const frames=new Map();
  let invalidFeedback=0;
  for(const e of inWindow){
   const f=e.args?.begin_frame_id,key=frameKey(f?.source_id,f?.sequence_number);
   if(!key){invalidFeedback++;continue;}
   if(!frames.has(key))frames.set(key,e.ts);
  }
  const times=[...frames.values()],uniqueTimes=[...new Set(times)];
  const combinations={};
  for(const key of frames.keys()){
   const reporters=states.get(key);
   const set=reporters?[...reporters].sort().join('+'):'unmatched';
   combinations[set]=(combinations[set]??0)+1;
  }
  return [direction,{
   durationMs:(end.ts-start.ts)/1000,
   pipelineReportsByStart:reports??{},
   feedbackEvents:inWindow.length,
   invalidFeedback,
   duplicateSequenceEvents:inWindow.length-invalidFeedback-frames.size,
   distinctBeginFrames:frames.size,
   distinctFeedbackTimestamps:uniqueTimes.length,
   beginFrameSources:[...new Set([...frames.keys()].map(key=>Number(key.split(':')[0])))],
   feedbackTimeGaps:gapStats(times),
   uniqueFeedbackTimeGaps:gapStats(uniqueTimes),
   reporterStateCombinations:combinations,
  }];
 }));
}
