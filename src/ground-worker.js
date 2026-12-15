import {makeRingSource} from './landing.js';
import {meshHeight} from './ground.js';
import {scatterSurface,makePropCellCache} from './surface-props.js';
const cellCache=makePropCellCache();

self.onmessage=({data:{id,target,seed,levels}})=>{
 const source=makeRingSource(target,seed,levels);
 const rings=Array.from({length:levels},(_,l)=>source(l));
 // Send terrain as soon as possible. Keep only vertex data for props,
 // which are optional if their preparation finishes after the mesh.
 const heightRings=rings.map(({data})=>({data:data.slice()}));
 self.postMessage({id,rings},rings.flatMap(({data,indices})=>[data.buffer,indices.buffer]));
 try {
  const props=scatterSurface(target,seed,(x,y)=>meshHeight(heightRings,x,y),undefined,undefined,cellCache);
  self.postMessage({id,props},Object.values(props).map(p=>p.buffer));
 } catch { self.postMessage({id,props:null}); }
};
