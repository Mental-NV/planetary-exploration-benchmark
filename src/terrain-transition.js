import {add,dot,scale,RADIUS,clamp} from './world.js';
import {smoothRange} from './flight.js';
import {relief,RING_STRIDE} from './landing.js';

// Cover the full 1,430 m canopy range. Taper before the shared boundary
// so the next ring needs no extra attribute, even at negative elevation.
export const TRANSITION_RING=8;
const edge=8*2**TRANSITION_RING;
// The incoming mesh temporarily follows the outgoing triangles. Compute
// the frame change once in doubles, then work entirely in metres.
export function replacementField(before,after,seed,height){
 const delta=add(scale(after.d,RADIUS+relief(after.d,seed)),scale(before.d,-RADIUS-relief(before.d,seed)));
 const row=v=>[dot(delta,v),dot(after.east,v),dot(after.north,v),dot(after.d,v)];
 const [a,b,c]=[before.east,before.north,before.d].map(row);
 return (x,y,z,line)=>{
  const gain=(1-smoothRange(1440,edge-48,Math.hypot(x,y)))*smoothRange(0,1,line);
  if(!gain)return 0;
  const u=a[0]+x*a[1]+y*a[2]+z*a[3],v=b[0]+x*b[1]+y*b[2]+z*b[3];
  const w=c[0]+x*c[1]+y*c[2]+z*c[3];
  return gain*clamp((height(u,v)-w)/c[3],-2,2);
 };
}

// Once generated, lattice coordinates are unused by the renderer. Reuse
// the first component for the vertical displacement of each vertex.
export function stageTransition(ring,field){
 const {data,batches}=ring;
 for(let i=0;i<data.length;i+=RING_STRIDE)
  data[i+3]=field(data[i],data[i+1],data[i+2],data[i+6]);
 if(batches)for(const {min,max} of batches){min[2]-=2;max[2]+=2;}
 ring.transition=true;
}
