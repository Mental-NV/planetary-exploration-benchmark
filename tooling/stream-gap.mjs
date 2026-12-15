// Swap spans are disjoint: each accepted replacement runs synchronously.
export function swapGapOverlap(lo,hi,swaps){
 return swaps.reduce((ms,s)=>ms+Math.max(0,Math.min(hi,s.done)-Math.max(lo,s.start)),0);
}
