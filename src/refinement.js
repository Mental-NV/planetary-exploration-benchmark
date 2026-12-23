// Each annulus is a forest of quadtrees on the same tangent lattice. An
// independent dyadic partition on shared ring borders makes the result
// independent of generation order. Interior leaves include every neighbor's
// hanging vertex in their triangle fan.
import {RADIUS,dot,dryTerrain,elevation} from './world.js';
import {MESH_END} from './flight.js';
import {makeRingSource,relief,ringSample} from './landing.js';
import {basinForSeed,localWaterLevel} from './inland-water.js';

const LOW_INLAND_RING=4;

function nearWatershed(frame,basin){
 return !!basin&&(dot(frame.d,basin.d)>.9998||!!basin.secondary&&dot(frame.d,basin.secondary.d)>.9998);
}

export function adaptiveRing(frame,seed,level,quality='high',view=null,first=3){
 const basin=basinForSeed(seed),s=2**level,outer=8*s,inner=outer/2;
 const datum=relief(frame.d,seed,basin);
 const index=new Map(),values=[],faces=[],nodes=[],leaves=[],batches=[];
 const key=(x,y)=>x*1048576+y;
 // Use a fixed partition at each shared border, including the join to
 // the regular near-field rings. Coarsen distant, subpixel relief.
 const low=quality==='low';
 // A summit near the limb can become the highest pixel in a column
 // even if its cell is hundreds of kilometres away. Estimate the
 // tangent ray at the lower end of the orbital/terrain handoff.
 const surface=Math.max(datum,localWaterLevel(frame.d,basin));
 const eye=surface-datum+MESH_END,dip=Math.sqrt(2*(MESH_END+surface)/RADIUS);
 const arid=!!dryTerrain(frame.d,seed,elevation(frame.d,seed));
 // Feeder streams can fit between two vertices, especially near the
 // steep ice margin. Bound their sampling step out to the 16 km ring.
 const nearHead=b=>b&&dot(frame.d,b.d)>.99992&&
  Math.abs(dot(frame.d,b.north)*RADIUS-2.4*b.length)<22000&&
  Math.abs(dot(frame.d,b.east)*RADIUS-.48*b.width)<22000;
 const feeder=nearHead(basin)?basin:nearHead(basin?.secondary)?basin.secondary:null;
 const watershed=nearWatershed(frame,basin);
 const inland=low&&first===LOW_INLAND_RING;
 function edgeStep(r){
  if(level===first&&r===inner)return s;
  if(!low||r>=32768)return r<=32?8:r<65536?Math.max(2,r/512):r<262144?r/128:r/16;
  if((watershed||inland)&&r<=4096)return Math.max(8,r/128);
  if(r<=256)return 64;
  return Math.max(16,Math.min(r/32,feeder?32:Infinity));
 }
 const {d,east,north}=frame;
 const station=feeder&&dot(d,feeder.north)*RADIUS-2.4*feeder.length;
 const dx=feeder&&dot(east,feeder.north),dy=feeder&&dot(north,feeder.north);
 const factor=quality==='ultra'?.75:quality==='high'?1:quality==='medium'?2.5:5;
 // Nodes are either four child offsets, or [-1, first index, end index, 0].
 function vertex(x,y){
  const k=key(x,y);
  let i=index.get(k);
  if(i!==undefined)return i;
  const {m,z,h,line}=ringSample(frame,seed,basin,datum,x,y);
  i=values.length/10;
  values.push(x*m,y*m,z,x,y,h,line,0,0,0);
  index.set(k,i);return i;
 }
 const height=i=>values[10*i+2];
 const line=i=>values[10*i+6];
 const corners=new Set();
 function split(x,y,w){
  const off=nodes.length;nodes.push(-1,0,0,0);
  const a=vertex(x,y),b=vertex(x+w,y),c=vertex(x+w,y+w),e=vertex(x,y+w);
  const u=w/2;
  const cx=x+u,cy=y+u;
  const range=Math.max(180,Math.hypot(cx,cy));
  const outerCell=Math.max(Math.abs(cx),Math.abs(cy))+u===outer;
  const innerCell=Math.max(Math.abs(cx),Math.abs(cy))-u===inner;
  const floor=outerCell?edgeStep(outer):innerCell?edgeStep(inner):2;
  const upstream=feeder&&level<=11&&Math.abs(station+cx*dx+cy*dy)<4200+w;
  // Test world-space residual in units of projected pixels. Limit the
  // smallest cells by ring scale to bound work even on steep cliffs.
  const m=vertex(cx,cy),z=height(m);
  const delta=Math.max(Math.abs(z-(height(a)+height(c))*.5),
                       Math.abs(z-(height(b)+height(e))*.5));
  let refine=false;
  // Give unsampled relief 5% of the cell width in headroom. Use High's
  // error budget on every preset where a crest can reach this ray.
  const limb=level>=12&&level<=14&&
   Math.max(z,height(a),height(b),height(c),height(e))+.05*w>eye-range*dip;
  if((!low||limb)&&w>Math.max(floor,s/128)&&level<=14){
   const detail=limb?1:factor;
   const shore=[a,b,c,e].some(i=>Math.abs(line(i))<w*.15);
   let tolerance=range*.0013*detail*Math.max(1,range/14000);
   if(arid&&level<=10)tolerance*=.85;
   if(view){
    // For a vertical perturbation dz the projected displacement scales
    // as focal * horizontal range / depth². Retain the omnidirectional
    // floor for sudden reversals and limit additional subdivision.
    const depth=cx*view.forward[0]+cy*view.forward[1]+(z-view.eye)*view.forward[2];
    if(depth>0&&depth*view.diagonal+w>=Math.hypot(cx,cy,z-view.eye)){
     const metresPerPixel=depth*depth/(view.focal*range);
     tolerance=Math.max(.62*tolerance,Math.min(tolerance,1.6*detail*metresPerPixel));
    }
   }
   refine=w>s/2||delta>tolerance||(shore&&(w>Math.max(4,range*.008*detail)||(upstream&&w>32)));
  }
  // A subpixel height error can still move a river surface by centimetres
  // between replacements. Bound the vertical error near the landing site,
  // including cells where a raised bank shares a triangle with open water.
  const near=watershed&&level<=9&&w>Math.max(8,floor);
  const distant=low&&level<=11&&w>Math.max(16,floor,upstream?Math.min(32,range*.04):range*.04);
  // A sparse inland triangle can move the roots of a whole stand when
  // the camera crosses a streaming boundary. Refine steep residuals
  // within the 4 km ring, limiting work even on broken ground.
  if(inland&&level<=9&&w>Math.max(32,floor,range/9)){
   refine=delta>Math.max(.5,range*.0006);
  }
  if(!refine&&(near||distant)){
   const lo=Math.min(line(a),line(b),line(c),line(e),line(m));
   if(lo<0){
    refine=delta>.02||Math.max(line(a),line(b),line(c),line(e),line(m))>=0;
   }else if(distant)refine=lo<w*.03||arid&&delta>range*.002;
  }
  if(refine){
   for(let i=0;i<4;i++)nodes[off+i]=split(x+(i&1)*u,y+(i>>1)*u,u);
  }else{
   for(const i of [a,b,c,e])corners.add(i);
   leaves.push([off,x,y,w]);
  }
  return off;
 }
 // Reserve a flat 16x16 root directory.
 for(let i=0;i<256;i++)nodes.push(-1);
 for(let by=-8;by<8;by+=4)for(let bx=-8;bx<8;bx+=4){
  if(bx>=-4&&bx<4&&by>=-4&&by<4)continue;
  batches.push({first:leaves.length,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
  for(let j=by;j<by+4;j++)for(let i=bx;i<bx+4;i++){
   nodes[(j+8)*16+i+8]=split(i*s,j*s,s);
  }
 }
 const rim=(x,y,dx,dy)=>{
  const r=Math.max(Math.abs(x+dx/2),Math.abs(y+dy/2));
  if(r!==inner&&r!==outer)return false;
  return (dx===0&&Math.abs(x)===r)||(dy===0&&Math.abs(y)===r);
 };
 function edge(out,x,y,dx,dy){
  const mx=x+dx/2,my=y+dy/2;
  const boundary=rim(x,y,dx,dy);
  const span=Math.abs(dx+dy),radius=Math.max(Math.abs(mx),Math.abs(my));
  const stitch=boundary&&span>edgeStep(radius);
  if(stitch||corners.has(index.get(key(mx,my)))){
   edge(out,x,y,dx/2,dy/2);edge(out,mx,my,dx/2,dy/2);
  }else out.push(vertex(x,y));
 }
 function tri(a,b,c){
  faces.push(a,b,c);
  a*=10;b*=10;c*=10;
  const ax=values[b]-values[a],ay=values[b+1]-values[a+1],az=values[b+2]-values[a+2];
  const bx=values[c]-values[a],by=values[c+1]-values[a+1],bz=values[c+2]-values[a+2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  for(const i of [a,b,c]){values[i+7]+=nx;values[i+8]+=ny;values[i+9]+=nz;}
 }
 let batch=-1;
 for(let n=0;n<leaves.length;n++){
  const [off,x,y,w]=leaves[n];
  if(batches[batch+1]?.first===n)batches[++batch].start=faces.length;
  const group=batches[batch];
  const sides=[];
  edge(sides,x,y,w,0);edge(sides,x+w,y,0,w);edge(sides,x+w,y+w,-w,0);edge(sides,x,y+w,0,-w);
  nodes[off+1]=faces.length;
  const m=vertex(x+w/2,y+w/2);
  for(let j=0;j<sides.length;j++)tri(m,sides[j],sides[(j+1)%sides.length]);
  nodes[off+2]=faces.length;
  group.count=faces.length-group.start;
  sides.push(m);
  for(const i of sides)for(let k=0;k<3;k++){
   group.min[k]=Math.min(group.min[k],values[10*i+k]);
   group.max[k]=Math.max(group.max[k],values[10*i+k]);
  }
 }
 for(let i=7;i<values.length;i+=10){
  const len=Math.hypot(values[i],values[i+1],values[i+2])||1;
  values[i]/=len;values[i+1]/=len;values[i+2]/=len;
 }
 return {batches,data:new Float32Array(values),indices:new Uint32Array(faces),tree:new Int32Array(nodes)};
}

// Projected triangles can straddle a lattice boundary. Search intersecting
// nodes with a conservative radial displacement margin (12 km on 6371 km).
export function refinedHeight({tree,data,indices},x,y,step,channel){
 const radius=Math.max(Math.abs(x),Math.abs(y));
 if(radius<step*3.98||radius>step*8.02)return;
 const pad=.002*radius+.00001;
 function search(node,x0,y0,w){
  if(node<0||x<x0-pad||y<y0-pad||x>x0+w+pad||y>y0+w+pad)return;
  if(tree[node]>=0){
   const h=w/2;
   for(let n=0;n<4;n++){
    const result=search(tree[node+n],x0+(n&1)*h,y0+(n>>1)*h,h);
    if(result!==undefined)return result;
   }
   return;
  }
  for(let k=tree[node+1];k<tree[node+2];k+=3){
   const a=indices[k]*10,b=indices[k+1]*10,c=indices[k+2]*10;
   const dx=x-data[a],dy=y-data[a+1];
   const bx=data[b]-data[a],by=data[b+1]-data[a+1],cx=data[c]-data[a],cy=data[c+1]-data[a+1];
   const det=bx*cy-cx*by;
   const p=(dx*cy-dy*cx)/det,q=(dy*bx-dx*by)/det;
   if(p>=-1e-7&&q>=-1e-7&&p+q<=1.0000001)
    return data[a+channel]+p*(data[b+channel]-data[a+channel])+q*(data[c+channel]-data[a+channel]);
  }
 }
 for(let j=Math.max(-8,Math.floor((y-pad)/step));j<=Math.min(7,Math.floor((y+pad)/step));j++)
  for(let i=Math.max(-8,Math.floor((x-pad)/step));i<=Math.min(7,Math.floor((x+pad)/step));i++){
   const result=search(tree[(j+8)*16+i+8],i*step,j*step,step);
   if(result!==undefined)return result;
  }
}

function firstAdaptiveRing(frame,seed,quality){
 if(quality!=='low'||nearWatershed(frame,basinForSeed(seed)))return 3;
 const macro=elevation(frame.d,seed);
 // On low coasts a single coarse triangle can bridge a bay and put a
 // wet point well above sea level, even far from any river mouth.
 if(Math.abs(macro)<250||dryTerrain(frame.d,seed,macro))return 6;
 if(macro>0)return LOW_INLAND_RING;
 // Over deep ocean keep the regular grid through 8 km.
 return 11;
}
export function terrainSource(frame,seed,levels,quality='low',view=null){
 const base=makeRingSource(frame,seed,levels);
 const first=firstAdaptiveRing(frame,seed,quality);
 return l=>l>=first?adaptiveRing(frame,seed,l,quality,view,first):base(l);
}
