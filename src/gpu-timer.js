import {percentile} from './quality.js';

export function makeGpuTimer(gl,{stride=8,limit=6,history=90}={}){
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const pending=[],available=[],values=[];
 let open=null,tick=0;
 function clear(){
  if(open){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.deleteQuery(open);open=null;}
  for(const q of [...pending,...available])gl.deleteQuery(q);
  pending.length=available.length=values.length=0;tick=0;
 }
 function begin(){
  if(!ext)return;
  if(gl.getParameter(ext.GPU_DISJOINT_EXT)){clear();return;}
  while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
   const q=pending.shift(),ns=gl.getQueryParameter(q,gl.QUERY_RESULT);
   if(Number.isFinite(ns)&&ns>0){values.push(ns/1e6);if(values.length>history)values.shift();}
   available.push(q);
  }
  if(open||pending.length>=limit||tick++%stride!==0)return;
  open=available.pop()??gl.createQuery();
  if(open)gl.beginQuery(ext.TIME_ELAPSED_EXT,open);
 }
 function end(){
  if(!open)return;
  gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(open);open=null;
 }
 function stats(){
  return {supported:!!ext,samples:values.length,p50Ms:percentile(values,.5),p95Ms:percentile(values,.95)};
 }
 return {begin,end,stats,clear};
}
