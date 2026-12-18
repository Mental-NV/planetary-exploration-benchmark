import {terrainSource} from './refinement.js';
import {meshHeight} from './ground.js';
import {scatterSurface,makePropCellCache} from './surface-props.js';
const cellCache=makePropCellCache();

self.onmessage=({data:{id,target,seed,levels,quality,view}})=>{
 const source=terrainSource(target,seed,levels,quality,view);
 const rings=Array.from({length:levels},(_,l)=>source(l));
 // Send terrain as soon as possible. Keep only vertex data for props,
 // which are optional if their preparation finishes after the mesh.
 const heightRings=rings.slice(0,10).map(({data,tree,indices})=>({
  data:data.slice(),tree:tree?.slice(),indices:tree?indices.slice():undefined
 }));
 self.postMessage({id,rings},rings.flatMap(({data,indices,tree})=>tree?[data.buffer,indices.buffer,tree.buffer]:[data.buffer,indices.buffer]));
 try {
  const props=scatterSurface(target,seed,(x,y)=>meshHeight(heightRings,x,y),undefined,undefined,cellCache);
  self.postMessage({id,props},Object.values(props).map(p=>p.buffer));
 } catch { self.postMessage({id,props:null}); }
};
