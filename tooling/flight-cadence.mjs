// Time rAF callbacks separately from compositor feedback. Keep disjoint
// runs separate so the turnaround on the ground is excluded from motion.
export function flightCadence(samples,phase=null,lo=0,hi=Infinity){
 const gaps=[];
 let frames=0,previous=null;
 for(const s of samples){
  const keep=phase?s.phase===phase:s.phase==='ascent'||s.phase==='descent';
  if(!keep||s.alt<lo||s.alt>hi){
   previous=null;
   continue;
  }
  if(previous?.phase===s.phase)gaps.push(Math.round((s.ms-previous.ms)*1e6)/1e6);
  frames++;
  previous=s;
 }
 gaps.sort((a,b)=>a-b);
 const pct=p=>gaps[Math.ceil(p*gaps.length)-1]??null;
 const over=ms=>gaps.filter(x=>x>ms).length;
 return {frames,intervals:gaps.length,p50Ms:pct(.50),p95Ms:pct(.95),p99Ms:pct(.99),maxMs:pct(1),
  over33ms:over(33.3),over50ms:over(50),over100ms:over(100)};
}
