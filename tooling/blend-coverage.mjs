// Coverage diagnostic, not a smoothness classifier. Callback timestamps are not
// presented-frame timestamps or proof that the recorder captured those frames.
const REVIEW_GAP_MS=100; // Reject sparse motion evidence, not a performance target.
export function blendCoverage(samples,phase,lo=4200,hi=16000){
 const frames=samples.filter(s=>s.phase===phase);
 const inside=frames.filter(s=>s.alt>=lo&&s.alt<=hi);
 const outsideStart=s=>phase==='descent'?s.alt>hi:s.alt<lo;
 const outsideEnd=s=>phase==='descent'?s.alt<lo:s.alt>hi;
 const from=frames.findIndex(outsideStart);
 const through=from<0?-1:frames.findIndex((s,i)=>i>from&&outsideEnd(s));
 const bracketed=from>=0&&through>from;
 let longest=null;
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i];
  if(Math.max(a.alt,b.alt)<lo||Math.min(a.alt,b.alt)>hi)continue;
  const ms=b.ms-a.ms;
  if(!longest||ms>longest.ms)longest={ms,fromAltitude:a.alt,toAltitude:b.alt};
 }
 return {inBandCallbacks:inside.length,bracketed,longestOverlappingGap:longest,
  reviewGapLimitMs:REVIEW_GAP_MS,
  visualStatus:!bracketed||inside.length<2?'inconclusive: missing coverage':
   !longest||longest.ms>REVIEW_GAP_MS?'inconclusive: sparse callbacks':'unverified: inspect motion evidence'};
}
