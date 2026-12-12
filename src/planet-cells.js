import {RADIUS,fromGeo,toGeo,hash,clamp} from './world.js';
const TAU=Math.PI*2;
const wrap=(k,n)=>(k%n+n)%n;

// Rows and columns belong to the planet, never a camera or a patch.
// Longitude resolution follows row latitude to bound cell distortion.
export function* planetCells(center,spacing,extent,seed,band){
 const step=spacing/RADIUS,[lat,lon]=toGeo(center),maxRow=Math.ceil(Math.PI/step)-1;
 const angular=(extent+2*spacing)/RADIUS;
 const first=Math.max(0,Math.floor((lat+Math.PI/2-angular)/step));
 const last=Math.min(maxRow,Math.floor((lat+Math.PI/2+angular)/step));
 for(let row=first;row<=last;row++){
  const phi0=-Math.PI/2+row*step;
  const mid=clamp(phi0+.5*step,-Math.PI/2,Math.PI/2);
  const cols=Math.max(1,Math.round(TAU*Math.cos(mid)/step));
  const lonStep=TAU/cols;
  const middle=Math.floor((lon+Math.PI)/lonStep);
  const span=Math.min(cols,Math.ceil(angular/(Math.max(.0000001,Math.cos(mid))*lonStep))+2);
  const len=Math.min(cols,2*span+1),low=len===cols?0:middle-span;
  for(let n=0;n<len;n++){
   const col=wrap(low+n,cols);
   const rnd=offset=>hash(row,col,band+offset,seed^0x572941);
   const phi=clamp(phi0+(.11+.78*rnd(2))*step,-Math.PI/2+1e-12,Math.PI/2-1e-12);
   const lam=-Math.PI+(col+.11+.78*rnd(1))*lonStep;
   yield {direction:fromGeo(phi,lam),rnd,row,col};
  }
 }
}
