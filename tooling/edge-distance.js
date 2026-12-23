// Use the water-side pixel for shorelines and the surface-side pixel for
// horizons. Ignore the image border and diagonal-only contact.
export function extractEdges(rgba,w,h){
 const mask=new Uint8Array(w*h),shore=[],horizon=[];
 for(let i=0;i<mask.length;i++)mask[i]=rgba[4*i]>100?1:rgba[4*i+2]>100?2:0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,value=mask[i];
  if(!value)continue;
  const left=x?mask[i-1]:value,right=x<w-1?mask[i+1]:value;
  const down=y?mask[i-w]:value,up=y<h-1?mask[i+w]:value;
  if(value===2&&(left===1||right===1||down===1||up===1))shore.push(i);
  if(!left||!right||!down||!up)horizon.push(i);
 }
 return {shore,horizon};
}

// Exact directed pixel distances. Search outward in rows until their
// vertical separation alone exceeds the best distance found so far.
export function edgeDistance(source,target,width,height){
 const count=source.length;
 if(!count||!target.length)return {count,target:target.length,max:null,p95:null};
 const rows=Array.from({length:height},()=>[]);
 for(const p of target)rows[Math.floor(p/width)].push(p%width);
 for(const row of rows)row.sort((a,b)=>a-b);
 const distances=source.map(p=>{
  const x=p%width,y=Math.floor(p/width);
  let best=Infinity;
  function visit(row,dy){
   if(!row?.length)return;
   let lo=0,hi=row.length;
   while(lo<hi){
    const mid=(lo+hi)>>1;
    if(row[mid]<x)lo=mid+1;else hi=mid;
   }
   if(lo<row.length)best=Math.min(best,dy*dy+(x-row[lo])**2);
   if(lo)best=Math.min(best,dy*dy+(x-row[lo-1])**2);
  }
  visit(rows[y],0);
  for(let dy=1;dy*dy<best&&dy<height;dy++){
   visit(rows[y-dy],dy);visit(rows[y+dy],dy);
  }
  return Math.sqrt(best);
 }).sort((a,b)=>a-b);
 return {count,target:target.length,max:distances.at(-1),p95:distances[Math.ceil(.95*count)-1]};
}
