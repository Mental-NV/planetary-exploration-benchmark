import {makeRingSource} from './landing.js';

self.onmessage=({data:{target,seed,levels}})=>{
 const source=makeRingSource(target,seed,levels);
 const rings=Array.from({length:levels},(_,l)=>source(l));
 self.postMessage(rings,rings.flatMap(({data,indices})=>[data.buffer,indices.buffer]));
};
