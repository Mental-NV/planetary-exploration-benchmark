import {RADIUS,elevation,scale,unit,add} from './world.js';
export const FACES = [
  [[1,0,0],[0,0,-1],[0,1,0]], [[-1,0,0],[0,0,1],[0,1,0]],
  [[0,1,0],[1,0,0],[0,0,-1]], [[0,-1,0],[1,0,0],[0,0,1]],
  [[0,0,1],[1,0,0],[0,1,0]], [[0,0,-1],[-1,0,0],[0,1,0]]
];
export function direction(face,u,v) {
  const [normal,s,t]=FACES[face];
  return unit(add(normal,add(scale(s,u),scale(t,v))));
}
export function tileBounds(level,x,y) {
  const width=2/2**level;
  return {u:-1+x*width,v:-1+y*width,width};
}
// Sample every edge in global cube-face coordinates before subtracting the
// patch origin. Keeping the origin in float64 avoids baking a 6371-km offset
// into the per-vertex float32 buffer.
export function makePatch({face,level,x,y,seed,segments=16}) {
  if(!Number.isInteger(segments)||segments<1||segments>254)throw RangeError('segments must be 1–254');
  const {u,v,width}=tileBounds(level,x,y);
  const mid=direction(face,u+width*.5,v+width*.5);
  const origin=scale(mid,RADIUS+elevation(mid,seed));
  const size=segments+1;
  const vertices=new Float32Array(3*size*size);
  const indices=new Uint16Array(6*segments**2);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const d=direction(face,u+width*i/segments,v+width*j/segments);
    const world=scale(d,RADIUS+elevation(d,seed));
    const k=3*(j*size+i);
    for(let n=0;n<3;n++)vertices[k+n]=world[n]-origin[n];
  }
  let k=0;
  for(let j=0;j<segments;j++)for(let i=0;i<segments;i++){
    const a=j*size+i,b=a+1,c=a+size,d=c+1;
    indices.set([a,b,c,b,d,c],k);k+=6;
  }
  return {origin,vertices,indices,segments};
}
export function vertexWorld(p,i,j) {
  const k=3*(j*(p.segments+1)+i);
  return p.origin.map((v,n)=>v+p.vertices[k+n]);
}
