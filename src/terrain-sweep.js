import {RING_STRIDE} from './landing.js';

// The camera follows a straight segment between submissions. Over each
// triangle the two endpoint terrain surfaces are planes. At any intermediate
// morph weight the ground lies below their upper envelope. Along the segment
// it therefore suffices to check both planes at the entry and exit edges.
export function segmentClearsTerrain(rings,from,to,weight,margin=.01){
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
 const minX=Math.min(from.x,to.x),maxX=Math.max(from.x,to.x);
 const minY=Math.min(from.y,to.y),maxY=Math.max(from.y,to.y);
 const floor=Math.min(from.z,to.z)-margin;
 const radius=Math.max(-minX,maxX,-minY,maxY);
 const inner=Math.max(0,minX,-maxX,minY,-maxY);
 for(let level=0;level<rings.length;level++){
  const step=2**level;
  if(level>0&&radius<step*3.98)break;
  if(inner>step*8.02)continue;
  const {indices,data,batches,transition}=rings[level];
  const morph=transition&&(weight>0||from.weight>0);
  const height=(i,w)=>data[i+2]+(morph?w*data[i+3]:0);
  function check(first,end){
   for(let j=first;j<end;j+=3){
    const a=indices[j]*RING_STRIDE,b=indices[j+1]*RING_STRIDE,c=indices[j+2]*RING_STRIDE;
    const ax=data[a],ay=data[a+1];
    if(Math.max(ax,data[b],data[c])<minX||Math.min(ax,data[b],data[c])>maxX||
       Math.max(ay,data[b+1],data[c+1])<minY||Math.min(ay,data[b+1],data[c+1])>maxY)continue;
    const bx=data[b]-ax,by=data[b+1]-ay,cx=data[c]-ax,cy=data[c+1]-ay;
    const det=bx*cy-cx*by;
    if(!det)continue;
    // Clip t to the three non-negative barycentric coordinates.
    const u=((from.x-ax)*cy-(from.y-ay)*cx)/det;
    const v=((from.y-ay)*bx-(from.x-ax)*by)/det;
    const du=(dx*cy-dy*cx)/det,dv=(dy*bx-dx*by)/det;
    let lo=0,hi=1;
    for(let i=0;i<3;i++){
     const start=i===0?u:i===1?v:1-u-v;
     const slope=i===0?du:i===1?dv:-du-dv;
     if(slope>0)lo=Math.max(lo,-start/slope);
     else if(slope<0)hi=Math.min(hi,-start/slope);
     else if(start< -1e-9){hi=-1;break;}
    }
    if(lo>hi)continue;
    const passes=morph&&from.weight!==weight?2:1;
    for(let i=0;i<passes;i++){
     const w=i?from.weight:weight;
     const z=height(a,w),rise=height(b,w)-z,run=height(c,w)-z;
     const gap=from.z-z-u*rise-v*run;
     const rate=dz-du*rise-dv*run;
     if(gap+rate*(rate>0?lo:hi)<margin)return false;
    }
   }
   return true;
  }
  if(!batches){
   if(!check(0,indices.length))return false;
  }else for(const {min,max,start,count} of batches){
   if(max[2]<floor||max[0]<minX||min[0]>maxX||max[1]<minY||min[1]>maxY)continue;
   if(!check(start,start+count))return false;
  }
 }
 return true;
}

// Keep requested velocity for the next tick. Shorten this stride until
// the chord clears the ridge, then stay on the original support surface.
export function safeStride(rings,from,x,y,clearance,weight,heightAt){
 if(x===from.x&&y===from.y)return {x,y};
 for(let i=0;i<20;i++){
  const z=heightAt(x,y)+clearance;
  if(segmentClearsTerrain(rings,from,{x,y,z},weight))return {x,y};
  x=(x+from.x)*.5;y=(y+from.y)*.5;
 }
 return {x:from.x,y:from.y};
}
