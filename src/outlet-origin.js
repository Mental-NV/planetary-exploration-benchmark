import {RADIUS,continentalHeight,dot,unit,clamp} from './world.js';
import {basinForSeed} from './inland-water.js';

// Near a river mouth the sea and the river can have separate banks only
// metres apart. Reduce coordinates in double precision before projecting.
export function outletOrigin(camera,seed){
 const here=unit(camera),primary=basinForSeed(seed);
 for(const b of [primary,primary?.secondary]){
  if(!b||dot(b.d,here)<.99988)continue;
  const x=dot(camera,b.east)*RADIUS,y=dot(camera,b.north)*RADIUS;
  const distance=Math.max(Math.abs(x)*.5,Math.abs(y-b.mouth));
  if(distance>=6000)continue;
  const cells=new Int32Array(19*3),phase=new Float32Array(19*4);
  let i=0;
  for(const band of [720,3900,8400,290000]){
   let frequency=band;
   for(let j=0;j<(band===290000?4:5);j++,i++){
    for(let k=0;k<3;k++){
     const v=here[k]*frequency;
     cells[i*3+k]=Math.floor(v);
     phase[i*4+k]=v-Math.floor(v);
    }
    phase[i*4+3]=frequency/RADIUS;
    frequency*=2.035;
   }
  }
  // The broad continental field changes slowly over the close patch.
  const gradient=here.map((_,i)=>{
   const at=s=>continentalHeight(here.map((v,k)=>v+(k===i?s/RADIUS:0)),seed);
   return (at(10)-at(-10))/20;
  });
  const fade=clamp((6000-distance)/2000,0,1);
  return {cells,phase,gradient:[...gradient,continentalHeight(here,seed)],
   station:[x,y,b.estuary,fade*fade*(3-2*fade)],east:b.east,north:b.north};
 }
 return null;
}
