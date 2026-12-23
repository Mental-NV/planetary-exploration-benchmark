// Compact the surviving instances once per view. A spatial group can be
// visible while almost every member lies outside the lens or detail range.
// Keep the full packed window for shadow casters outside the view.
export function makeVisibleStream(){
 let stream=new Float32Array(),detail=new Float32Array();
 function clear(){stream=detail=new Float32Array();}
 function collect(items,eye,forward,right,up,px,py,density,previousWeight){
  const nx=Math.hypot(1,px),ny=Math.hypot(1,py);
  const maximum=Math.fround(density);
  let capacity=0,largest=0;
  for(const {count,item} of items){
   capacity+=count*(item.detail?2:1);
   if(item.detail)largest=Math.max(largest,count);
  }
  if(stream.length<7*capacity)stream=new Float32Array(7*capacity);
  if(detail.length<7*largest)detail=new Float32Array(7*largest);
  function visible(x,y,z,radius,range){
   const d2=x*x+y*y+z*z;
   if(d2>(range+radius)**2)return false;
   const depth=x*forward[0]+y*forward[1]+z*forward[2];
   if(depth<=-radius)return false;
   const sideways=x*right[0]+y*right[1]+z*right[2];
   if(Math.abs(sideways*px)>depth+radius*nx)return false;
   const vertical=x*up[0]+y*up[1]+z*up[2];
   return Math.abs(vertical*py)<=depth+radius*ny;
  }
  let next=0;
  const batches=[];
  for(const {item,count,range,branchRange} of items){
   const a=item.packed,start=next;
   let twigs=0;
   for(const {center,radius,offset,count:batch} of item.groups){
    if(offset>=count)break;
    if(!visible(center[0]-eye[0],center[1]-eye[1],center[2]-eye[2],radius,range))continue;
    for(let i=offset*7;i<(offset+batch)*7;i+=7){
     const variation=a[i+5];
     if(variation>maximum)continue;
     const x=a[i]-eye[0],y=a[i+1]-eye[1],z=a[i+2]+previousWeight*a[i+6]-eye[2];
     // Match the GLSL float product before taking its fractional part.
     // The mesh bound allows maximum wind and a small rounding margin.
     const phase=Math.fround(variation*23),gain=.84+.16*(phase-Math.floor(phase));
     const r=1.52*a[i+3]+.03;
     if(!visible(x,y,z,r,range*gain))continue;
     for(let k=0;k<7;k++)stream[next++]=a[i+k];
     if(item.detail&&x*x+y*y+z*z<=(branchRange*gain+r)**2)
      for(let k=0;k<7;k++)detail[twigs++]=a[i+k];
    }
   }
   if(start===next)continue;
   batches.push({item,range,branchRange,start:start/7,length:(next-start)/7,extra:twigs/7});
   if(twigs){stream.set(detail.subarray(0,twigs),next);next+=twigs;}
  }
  return {data:stream.subarray(0,next),batches};
 }
 return {collect,clear};
}
