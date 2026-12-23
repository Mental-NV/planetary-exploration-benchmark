import assert from 'node:assert/strict';
import {RADIUS,toGeo,unit,cross,dot} from '../src/world.js';
import {landingFrame,relief} from '../src/landing.js';
import {relativeToWorld} from '../src/navigation.js';
import {propBands} from '../src/surface-props.js';

const metres=(a,b)=>RADIUS*Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
// Invert planetCells at the observed root. The interior jitter leaves
// enough distance to the cell edges to identify even 3 m grass cells.
export function identities(arrival,origin,seed,radius=100){
 const result=new Map(),frame=landingFrame(arrival.point),datum=relief(frame.d,seed);
 for(const [kind,x,y,z,size,yaw,variation] of arrival.instances){
  const d=unit(relativeToWorld(frame,datum,x,y,z+.03));
  if(metres(origin,d)>radius)continue;
  const {key,spacing}=Object.values(propBands).find(b=>b.kinds.includes(kind));
  const [lat,lon]=toGeo(d),step=spacing/RADIUS,row=Math.floor((lat+Math.PI/2)/step);
  const cols=Math.round(2*Math.PI*Math.cos((row+.5)*step-Math.PI/2)/step);
  const col=Math.floor((lon+Math.PI)*cols/(2*Math.PI)),id=[key,row,col].join('/');
  assert.ok(!result.has(id),id);
  result.set(id,{kind,size,variation,d,yaw});
 }
 return result;
}
