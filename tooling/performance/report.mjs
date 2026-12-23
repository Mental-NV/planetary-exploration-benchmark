import {presets} from './checkpoint.mjs';

function summarize(rows){
 const worst=key=>Math.max(...rows.map(r=>r.cadence[key])).toFixed(1);
 const gaps=rows.map(r=>r.feedback.uniqueFeedbackTimeGaps.maxMs);
 const count=state=>rows.reduce((n,r)=>n+(r.feedback.pipelineReportsByStart[state]??0),0);
 return {
  cadence:['p50Ms','p95Ms','p99Ms','maxMs'].map(worst).join(' / '),
  gap:gaps.every(Number.isFinite)?Math.max(...gaps).toFixed(2):'n/a',
  reports:[count('STATE_DROPPED'),count('STATE_PRESENTED_PARTIAL')].join(' / '),
 };
}

// Compare only complete groups. Never give the faster side an extra trial.
export function report(rows,pending){
 const tableRow=cells=>'| '+cells.join(' | ')+' |';
 const callbacks=['| Preset | Site | Weather | Before (ms) | After (ms) |','|---|---|---|---|---|'];
 const feedback=['| Preset | Site | Weather | Gap before | Gap after | Reports before | Reports after |',
  '|---|---|---|---:|---:|---:|---:|'];
 for(const q of presets)for(const name of ['canopy','breakers'])for(const w of ['0','1']){
  const group=rows.filter(r=>r.quality===q&&r.name===name&&r.weather===w);
  if(group.length!==6)continue;
  const [a,b]=[0,1].map(build=>summarize(group.filter(r=>r.build===build)));
  const label=[q[0].toUpperCase()+q.slice(1),name==='canopy'?'Forest':'Surf',w==='0'?'Clear':'Storm'];
  callbacks.push(tableRow([...label,a.cadence,b.cadence]));
  feedback.push(tableRow([...label,a.gap,b.gap,a.reports,b.reports]));
 }
 const total=key=>rows.reduce((n,r)=>n+r.cadence[key],0);
 return [
  rows.length+' of '+(rows.length+pending.length)+' trials complete with '+total('frames')+' motion samples.',
  'Only complete three-pair series appear below. Displayed FPS remains unverified.',
  '', '## Animation callbacks','',
  'Worst p50 / p95 / p99 / maximum in milliseconds. Intervals above 33.3 / 50 / 100 ms total '+
   [total('over33ms'),total('over50ms'),total('over100ms')].join(' / ')+'.','',...callbacks,
  '', '## Compositor feedback','',
  'Worst distinct timestamp gap in milliseconds and total dropped / partial pipeline reports.','',...feedback,
 ].join('\n');
}
