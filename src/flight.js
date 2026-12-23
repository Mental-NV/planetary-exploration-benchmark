import {add,clamp,cross,dot,scale,unit,lerp,flightAltitude} from './world.js';

export const MESH_START=16000;
export const MESH_END=4200;

// Last fraction of the descent still at or above the requested altitude.
export function descentTime(start,end,height){
 let lo=0,hi=1;
 for(let i=0;i<36;i++){
  const mid=(lo+hi)/2;
  if(flightAltitude(start,end,mid)>=height)lo=mid;else hi=mid;
 }
 return lo;
}

export function smoothRange(a,b,x){
 const t=clamp((x-a)/(b-a),0,1);
 return t*t*(3-2*t);
}

// Preserve the picked endpoint even for opposite sides of the globe.
export function routeDirection(from,to,t){
 if(t<=0)return from;
 if(t>=1)return to;
 const cosine=clamp(dot(from,to),-1,1);
 const projected=add(to,scale(from,-cosine));
 const tangent=Math.hypot(...projected)>1e-12?unit(projected):
   unit(cross(from,Math.abs(from[1])<.9?[0,1,0]:[1,0,0]));
 const angle=Math.acos(cosine)*t;
 return unit(add(scale(from,Math.cos(angle)),scale(tangent,Math.sin(angle))));
}

// Both pilot and director use yaw zero for the default north-facing orbit.
// Finish leveling before reaching the orbit, including the last fraction of a degree.
export function approachPitch(alt){
 const h=Math.log10(alt);
 return .07+.14*smoothRange(1.1,3.8,h)+(Math.PI/2-.21)*smoothRange(4.3,6.1,h);
}
export function transferLook(start,finish,t){
 const arc=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
 return {yaw:arc(start.yaw,finish.yaw),pitch:lerp(start.pitch,finish.pitch,t),roll:arc(start.roll,finish.roll)};
}
