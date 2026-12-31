import {outletOrigin} from './outlet-origin.js';
import {makeTerrainShadow,ridgeUniforms,ridgeReceiver} from './terrain-shadow.js';
import {cloudReceiver} from './cloud-shadow.js';
import {propShadow,shadowUniforms} from './prop-shadow.js';
import {waterUniforms} from './inland-water.js';
import {replacementField,stageTransition,TRANSITION_RING} from './terrain-transition.js';
import {MESH_START,smoothRange} from './flight.js';
import {GLOBAL_EXIT} from './navigation.js';
import {terrainSource,refinedHeight} from './refinement.js';
import {SWELL_CELLS,SWELL_VECTORS,swellHeight,swellPhases,WATER_WAVE_VECTORS,waterWavePhases} from './water-waves.js';
import {detailOrigin,soilOrigin} from './detail-origin.js';
import {dot,RADIUS} from './world.js';
import {ringIndex,RING_STRIDE} from './landing.js';
import {safeStride} from './terrain-sweep.js';
 // Interpolate the same two triangles sent to the mesh, not a more
 // detailed analytic height that could put the camera below a coarse tile.
export function meshHeight(rings,x,y,channel=2){
 const max=Math.max(Math.abs(x),Math.abs(y));
 const primary=Math.max(0,Math.ceil(Math.log2(max/8)));
 for(const l of [primary,primary-1,primary+1]){
  const ring=rings[l];if(!ring)continue;
  if(channel===3&&!ring.transition)return 0;
  const data=ring.data,step=2**l;
  if(ring.tree){
   const hit=refinedHeight(ring,x,y,step,channel);
   if(hit!==undefined)return hit;
   continue;
  }
  const i0=Math.floor(x/step),j0=Math.floor(y/step);
  for(let j=Math.max(-8,j0-1);j<=Math.min(7,j0+1);j++){
   for(let i=Math.max(-8,i0-1);i<=Math.min(7,i0+1);i++){
    if(l>0&&i>=-4&&i<4&&j>=-4&&j<4)continue;
    const a=RING_STRIDE*ringIndex(i,j,l,rings.length),b=RING_STRIDE*ringIndex(i+1,j,l,rings.length);
    const c=RING_STRIDE*ringIndex(i,j+1,l,rings.length),d=RING_STRIDE*ringIndex(i+1,j+1,l,rings.length);
    for(const [a0,b0,c0] of i===7&&j===7&&l<rings.length-1?[[a,b,d],[a,d,c]]:[[a,b,c],[b,d,c]]){
     const x0=data[a0],y0=data[a0+1],dx=x-x0,dy=y-y0;
     const bx=data[b0]-x0,by=data[b0+1]-y0,cx=data[c0]-x0,cy=data[c0+1]-y0;
     const det=bx*cy-cx*by;
     if(!det)continue;
     const u=(dx*cy-dy*cx)/det,v=(dy*bx-dx*by)/det;
     if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001){
      const h=data[a0+channel];return h+(data[b0+channel]-h)*u+(data[c0+channel]-h)*v;
     }
    }
   }
  }
 }
 return 0;
}
// Conservative horizon visibility: observer tangent length plus the
// tangent length of a potential 12-km summit, with margin for projection.
export function lastVisibleRing(cameraLocal,count){
 if(count<=0)return -1;
 const altitude=Math.max(0,cameraLocal[2]);
 const horizon=h=>Math.sqrt(h*(2*RADIUS+h));
 const span=Math.hypot(cameraLocal[0],cameraLocal[1])+1.35*(horizon(altitude)+horizon(12000));
 return Math.max(0,Math.min(count-1,Math.ceil(Math.log2(Math.max(8,span)/8))));
}
// Above the tallest summit, a ray at the bottom of the skyline strip
// must travel this far horizontally before it can touch terrain. Include
// the eye offset and a radius margin for projecting onto the local grid.
const LIMB_WIDTH=.032;
export function firstLimbRing(eye,offset,dip){
 const sine=Math.min(1,dip+LIMB_WIDTH);
 const reach=(eye-12000)*Math.sqrt(1/(sine*sine)-1);
 const halfWidth=(reach/1.003-offset)/Math.SQRT2;
 return Math.max(0,Math.ceil(Math.log2(Math.max(8,halfWidth)/8)));
}
const vert=`#version 300 es
layout(location=0) in vec3 local;
layout(location=1) in float oldHeightDelta;
uniform float previousWeight;
uniform float flatten;
layout(location=2) in float terrainHeight;
layout(location=3) in float signedWaterline;
layout(location=4) in vec3 localNormal;
uniform vec3 cameraLocal, rightLocal, upLocal, forwardLocal;
uniform vec2 projection;
uniform mat3 tangentToWorld,swellVectors,waveVectors;
uniform vec3 worldCamera,swellPhase,swellInfo,wavePhase;
uniform bool swellPatch;
out vec3 localPos,cameraRelative,smoothNormal;

out float reliefM, meshLine;
void main(){
 if(swellPatch){
  // Procedural rows with 2 m spacing. The tangent at the eye can differ
  // from that of the active terrain, especially just before a replacement.
  vec2 grid=2.*vec2(gl_VertexID/2,gl_InstanceID+(gl_VertexID&1))-${SWELL_CELLS}.;
  vec3 radial=normalize(worldCamera);
  vec3 north=normalize(cross(radial,tangentToWorld[0]));
  vec3 rel=grid.x*cross(north,radial)+grid.y*north;
  float radius=length(grid);
  rel-=radial*(swellInfo.x+dot(grid,grid)/12742000.);
  vec3 phase=swellPhase+rel*swellVectors;
  vec3 weights=vec3(.50,.26,.15);
  float chop=wavePhase.x+dot(rel,waveVectors[0]);
  float crossSea=phase.z-phase.x+2.*phase.y;
  // Keep the eye above every crest. Meet the mean sphere before the
  // overlap with the outer mesh so there is no moving open edge.
  float height=mix(min(.6*swellInfo.x,swellInfo.y),swellInfo.y,smoothstep(3.,25.,radius));
  height*=1.-smoothstep(80.,113.,radius);
  float lift=dot(weights,sin(phase))+.055*sin(chop)+.035*sin(crossSea);
  rel+=radial*(height*lift);
  vec3 slope=height*(swellVectors*(weights*cos(phase)+vec3(-1.,2.,1.)*.035*cos(crossSea))
                     +waveVectors[0]*.055*cos(chop));
  smoothNormal=normalize(radial-slope+radial*dot(radial,slope))*tangentToWorld;
  cameraRelative=rel*tangentToWorld;localPos=cameraLocal+cameraRelative;
  meshLine=swellInfo.z;reliefM=swellInfo.z;
 }else{
  localPos=local+vec3(0.,0.,previousWeight*oldHeightDelta);
  reliefM=terrainHeight;meshLine=signedWaterline;smoothNormal=localNormal;cameraRelative=localPos-cameraLocal;
  if(flatten>0.){
   vec3 planet=worldCamera+tangentToWorld*cameraRelative/6371000.;
   vec3 drop=(normalize(planet)-planet)*tangentToWorld*(6371000.*flatten);
   cameraRelative+=drop;localPos+=drop;
  }
 }
 float z=dot(forwardLocal,cameraRelative);
 // Keep near-plane clipping linear, even for coarse triangles crossing the eye.
 gl_Position=vec4(dot(rightLocal,cameraRelative)*projection.x,dot(upLocal,cameraRelative)*projection.y,z-.02,z);
}
`;
export function visibleBatch({min,max},eye,planes,margin=.1){
 return planes.every(p=>p.reduce((t,n,k)=>t+n*((n>0?max:min)[k]-eye[k]),0)>=-margin);
}
export function makeGroundRenderer(gl,makeProgram,frag,quality=()=>'low',projection=()=>null){
 const program=makeProgram(vert,frag.replace('#include <prop-shadow>',propShadow)
  .replace('#include <ridge-shadow>',ridgeReceiver)
  .replace('#include <cloud-shadow>',cloudReceiver)),bindWater=waterUniforms(gl,program);
 const bindShadow=shadowUniforms(gl,program);
 const bindRidge=ridgeUniforms(gl,program);
 const shadowMap=makeTerrainShadow(gl,makeProgram);
 const u=Object.fromEntries(['windScale','previousWeight','cameraLocal','rightLocal','upLocal','forwardLocal','projection','sunLocal','height','opacity','seed','seconds','weather','cloudSteps','sun','worldCamera','tangentToWorld','treeDensity','waveScale','depthOnly','detailOffset','detailBlock','terrainDetail','coarseCoast','waveVectors','wavePhase'].map(x=>[x,gl.getUniformLocation(program,x)]));
 for(const name of ['viewport','lens','rightDir','upDir','forwardDir','reflectedSky','soilAnchor','soilOffset'])u[name]=gl.getUniformLocation(program,name);
 for(const name of ['shoreStation','shoreGradient','shoreEast','shoreNorth','shorePhase[0]','shoreCells[0]'])u[name]=gl.getUniformLocation(program,name);
 u.wakeCount=gl.getUniformLocation(program,'wakeCount');
 u.flatten=gl.getUniformLocation(program,'flatten');
 u.horizonDip=gl.getUniformLocation(program,'horizonDip');
 u.wakeSources=gl.getUniformLocation(program,'wakeSources[0]');
 gl.useProgram(program);
 for(const name of ['swellVectors','swellPhase','swellInfo','swellPatch'])u[name]=gl.getUniformLocation(program,name);
 gl.uniformMatrix3fv(u.swellVectors,false,SWELL_VECTORS);
 gl.uniformMatrix3fv(u.waveVectors,false,WATER_WAVE_VECTORS);
 let rings=[],frame,seed,preparedTier,lastCounts={rings:0,draws:0,triangles:0},staging=null;
 const levels=21;
 let elapsed=1;
 const previousWeight=()=>1-smoothRange(0,.48,elapsed);
 const offsetAt=(x,y)=>meshHeight(rings,x,y,3);
 const finalHeight=(x,y)=>meshHeight(rings,x,y);
 const heightAt=(x,y)=>finalHeight(x,y)+(elapsed<.48?offsetAt(x,y)*previousWeight():0);
 let lastBuild=null;
 let worker=null,workerFailed=false,sequence=0,busy=false;
 function stopWorker(){worker?.terminate();worker=null;busy=false;}
 function dispose(list){
  for(const r of list){gl.deleteVertexArray(r.vao);gl.deleteBuffer(r.vbo);gl.deleteBuffer(r.ibo);}
 }
 function cancel(){
  if(busy)stopWorker();
  if(!staging)return;
  if(staging.waiting)clearTimeout(staging.timeout);
  dispose(staging.rings);staging=null;
 }
 function upload(source,l,field){
  const ring=source(l);
  if(field&&l<=TRANSITION_RING)stageTransition(ring,field);
  const {data,indices,tree,batches,transition}=ring;
  const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,RING_STRIDE*4,0);
  if(transition){gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,RING_STRIDE*4,12);}
  gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,RING_STRIDE*4,20);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.FLOAT,false,RING_STRIDE*4,24);
  gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,3,gl.FLOAT,false,RING_STRIDE*4,28);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao,vbo,ibo,count:indices.length,data,indices,tree,batches,transition};
 }
 function drawPasses(opacity,submit){
  if(opacity<1){
   // During the handoff the mesh is one translucent layer, not a stack
   // of translucent triangles. Resolve the visible depth before blending
   // it with the analytic pass; otherwise terrain behind the skyline
   // can leak through the nearest fragments.
   gl.uniform1i(u.depthOnly,1);gl.colorMask(false,false,false,false);submit();
   gl.colorMask(true,true,true,true);gl.depthFunc(gl.EQUAL);gl.depthMask(false);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  }
  gl.uniform1i(u.depthOnly,0);submit();
  if(opacity<1){gl.depthMask(true);gl.depthFunc(gl.LESS);}
  gl.disable(gl.BLEND);
 }
 // Metal can defer pipeline creation until it sees the attachment format,
 // vertex layout and blend state together. Submit one degenerate triangle
 // for each state while initializing the real scene framebuffer. No pixels
 // are written and the temporary buffers are released immediately.
 let initialized=false;
 function initializePasses(){
  if(initialized)return;
  initialized=true;
  const setup=upload(()=>({data:new Float32Array(RING_STRIDE),indices:new Uint16Array(3)}),0);
  gl.useProgram(program);gl.bindVertexArray(setup.vao);gl.enable(gl.DEPTH_TEST);
  bindShadow(null);
  const submit=()=>gl.drawElements(gl.TRIANGLES,3,gl.UNSIGNED_SHORT,0);
  drawPasses(.5,submit);drawPasses(1,submit);
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);dispose([setup]);
 }
 function releaseSite(){
  cancel();dispose(rings);rings=[];frame=null;seed=undefined;
 }
 const readyFor=(target,s)=>frame===target&&seed===s&&preparedTier===quality();
 function prepare(target,s,view=projection(target)){
  cancel();
  if(readyFor(target,s))return;
  dispose(rings);elapsed=1;frame=target;seed=s;rings=[];lastBuild=null;
  preparedTier=quality();
  const source=terrainSource(target,s,levels,preparedTier,view);
  for(let l=0;l<levels;l++)rings.push(upload(source,l));
 }
 function queue(target,s,onReady,{budgeted=false,waitForProps=false,view=projection(target)}={}){
  if(staging)return false;
  const tier=quality();
  const field=frame&&seed===s?replacementField(frame,target,s,heightAt):null;
  const requested=performance.now();
  let uploadMs=0;
  const job=staging={id:++sequence,rings:[],waiting:false,timeout:null};
  let source,preparedProps=null,queuedRings=null;
  const schedule=fn=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:60}):setTimeout(fn,0);
  const next=deadline=>{
   if(staging!==job)return;
   const first=job.rings.length,start=performance.now();
   // One ring always makes progress. Walking fills the rest of this batch
   // only if the browser still has idle time and the slice stayed short.
   do { job.rings.push(upload(source,job.rings.length,field)); }
   while(job.rings.length<levels&&job.rings.length-first<3&&
    (!budgeted||(performance.now()-start<4&&(deadline?.timeRemaining()??0)>3)));
   uploadMs+=performance.now()-start;
   if(job.rings.length<levels){schedule(next);return;}
   staging=null;
   // The caller can compute clearance against the staging mesh and atomically
   // switch without discarding the old mesh until the exact camera pose is known.
   let committed=false;
   onReady((x,y)=>meshHeight(job.rings,x,y)+(field?meshHeight(job.rings,x,y,3):0),()=>{
    if(committed)return;committed=true;dispose(rings);rings=job.rings;
    elapsed=field?0:1;preparedTier=tier;
    lastBuild={readyMs:performance.now()-requested,uploadMs,tier};frame=target;seed=s;
   },preparedProps);
   if(!committed)dispose(job.rings);
  };
  const local=()=>{source=terrainSource(target,s,levels,tier,view);schedule(next);};
  if(workerFailed||typeof Worker!=='function'){local();return true;}
  const fallback=()=>{
   if(staging!==job)return;
   clearTimeout(job.timeout);stopWorker();workerFailed=true;
   if(job.waiting){job.waiting=false;local();}
  };
  job.waiting=true;
  try{
   const instance=worker??=new Worker(new URL('./ground-worker.js',import.meta.url),{type:'module'});
   instance.onerror=e=>{e.preventDefault();if(worker===instance)fallback();};
   instance.onmessageerror=()=>{if(worker===instance)fallback();};
   const accept=rings=>{
    clearTimeout(job.timeout);job.waiting=false;
    source=l=>rings[l];schedule(next);
   };
   instance.onmessage=({data})=>{
    if(worker!==instance||data?.id!==job.id)return;
    if(Object.hasOwn(data,'props')){
     busy=false;
     if(staging===job){
      preparedProps=data.props;
      if(waitForProps&&job.waiting&&queuedRings){accept(queuedRings);queuedRings=null;}
     }
     instance.onmessage=instance.onmessageerror=instance.onerror=null;
     return;
    }
    if(staging!==job||!job.waiting)return;
    if(!Array.isArray(data.rings)||data.rings.length!==levels){fallback();return;}
    if(waitForProps)queuedRings=data.rings;else accept(data.rings);
   };
   job.timeout=setTimeout(fallback,tier==='low'?5000:12000);
   busy=true;instance.postMessage({id:job.id,target,seed:s,levels,quality:tier,view});
  }catch{fallback();}
  return true;
 }
 function shadow(sun,camera,alt){
  if(!frame||alt>=6500||quality()==='low')return null;
  return shadowMap(rings,[frame.east,frame.north,frame.d].map(axis=>dot(axis,sun)),camera,previousWeight());
 }
 function draw({ridge,reflection,wakes,skyline,treeDensity,wind,right,up,forward,lens,w,h,alt,opacity,cameraLocal,seconds,sun,worldCamera,weather,cloudSteps,waveScale,shadow,terrainDetail}){
  lastCounts={rings:0,draws:0,triangles:0};
  if(!frame||opacity<=0&&!skyline)return;
  const radius=Math.hypot(...worldCamera);
  const dip=Math.sqrt(Math.max(0,1-1/(radius*radius)));
  if(opacity<=0){
   const highest=dot(forward,worldCamera)+.5*lens*(Math.abs(dot(up,worldCamera))+w/h*Math.abs(dot(right,worldCamera)));
   if(highest< -(dip+LIMB_WIDTH)*radius*Math.hypot(1,.5*lens,.5*lens*w/h))return;
  }
  const local=v=>[dot(v,frame.east),dot(v,frame.north),dot(v,frame.d)];
  gl.useProgram(program);
  const flatten=skyline?smoothRange(MESH_START,GLOBAL_EXIT,alt):0;
  gl.uniform1f(u.flatten,flatten);
  gl.uniform2f(u.horizonDip,skyline?dip:-2,LIMB_WIDTH);
  bindWater(seed);
  gl.uniform1f(u.previousWeight,previousWeight());
  gl.uniform3fv(u.cameraLocal,cameraLocal);
  gl.uniform2f(u.viewport,w,h);gl.uniform1f(u.lens,lens);
  gl.uniform3fv(u.rightDir,right);gl.uniform3fv(u.upDir,up);gl.uniform3fv(u.forwardDir,forward);
  for(const [key,val] of Object.entries({rightLocal:right,upLocal:up,forwardLocal:forward,sunLocal:sun}))gl.uniform3fv(u[key],local(val));
  gl.uniformMatrix3fv(u.tangentToWorld,false,[...frame.east,...frame.north,...frame.d]);
  gl.uniform3fv(u.worldCamera,worldCamera);gl.uniform3fv(u.sun,sun);
  const surface=detailOrigin(worldCamera);
  gl.uniform3iv(u.detailBlock,surface.block);gl.uniform3fv(u.detailOffset,surface.offset);
  const soil=soilOrigin(worldCamera);
  gl.uniform3iv(u.soilAnchor,soil.anchor);gl.uniform3fv(u.soilOffset,soil.offset);
  const outlet=alt>8&&alt<4000?outletOrigin(worldCamera,seed):null;
  if(outlet){
   gl.uniform4fv(u.shoreStation,outlet.station);
   gl.uniform4fv(u.shoreGradient,outlet.gradient);
   gl.uniform3fv(u.shoreEast,outlet.east);gl.uniform3fv(u.shoreNorth,outlet.north);
   gl.uniform4fv(u['shorePhase[0]'],outlet.phase);
   gl.uniform3iv(u['shoreCells[0]'],outlet.cells);
  }else gl.uniform4f(u.shoreStation,0,0,0,0);
  gl.uniform1f(u.treeDensity,treeDensity);
  gl.uniform1i(u.wakeCount,wakes?.count??0);
  if(wakes?.count)gl.uniform4fv(u.wakeSources,wakes.data);
  gl.uniform1f(u.terrainDetail,terrainDetail);
  gl.uniform1f(u.coarseCoast,preparedTier==='low'?1:0);
  gl.uniform1f(u.windScale,wind);
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,reflection);
  gl.uniform1i(u.reflectedSky,4);
  if(reflection){lastCounts.draws++;lastCounts.triangles++;}
  bindRidge(ridge);
  if(ridge){
   lastCounts.draws+=ridge.draws;lastCounts.triangles+=ridge.triangles;
  }
  bindShadow(shadow);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1f(u.waveScale,waveScale);
  gl.uniform3fv(u.wavePhase,waterWavePhases(worldCamera,seconds));
  const eye=(Math.hypot(...worldCamera)-1)*RADIUS;
  const line=eye<120&&waveScale>0?meshHeight(rings,cameraLocal[0],cameraLocal[1],6):0;
  const swell=swellHeight(eye,line,waveScale);
  gl.uniform3fv(u.swellPhase,swellPhases(worldCamera,seconds));
  gl.uniform3f(u.swellInfo,eye,swell,line);
  gl.uniform1f(u.weather,weather);gl.uniform1i(u.cloudSteps,cloudSteps);
  gl.uniform2f(u.projection,2*h/(w*lens),2/lens);
  gl.uniform1f(u.height,alt);gl.uniform1f(u.seconds,seconds);gl.uniform1f(u.opacity,opacity);gl.uniform1ui(u.seed,seed);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
  const last=lastVisibleRing(cameraLocal,rings.length);
  const first=opacity>0?0:firstLimbRing(eye,Math.hypot(cameraLocal[0],cameraLocal[1]),dip);
  lastCounts.rings=last+1-first;
  // The mesh bounds describe full relief. Include possible vertex motion
  // toward the sphere, scaled by the largest frustum plane normal.
  const margin=.1+flatten*12000*Math.hypot(1,.5*lens*Math.max(1,w/h));
  const planes=[right,up].flatMap((axis,i)=>[-1,1].map(sign=>
   local(axis.map((v,k)=>v*sign+forward[k]*lens*.5*(i?1:w/h)))));
  const submit=()=>{
   if(swell>0){
    gl.bindVertexArray(null);gl.uniform1i(u.swellPatch,1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(SWELL_CELLS+1),SWELL_CELLS);
    gl.uniform1i(u.swellPatch,0);
    lastCounts.draws++;lastCounts.triangles+=2*SWELL_CELLS**2;
   }
   for(let l=last;l>=first;l--){
    const {vao,count,batches}=rings[l];
    gl.bindVertexArray(vao);
    if(!batches){
     gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
     lastCounts.draws++;lastCounts.triangles+=count/3;continue;
    }
    let start=0,length=0;
    const flush=()=>{
     if(!length)return;
     gl.drawElements(gl.TRIANGLES,length,gl.UNSIGNED_INT,start*4);
     lastCounts.draws++;lastCounts.triangles+=length/3;length=0;
    };
    for(const group of batches){
     if(!visibleBatch(group,cameraLocal,planes,margin)){flush();continue;}
     if(!length)start=group.start;
     length+=group.count;
    }
    flush();
   }
  };
  drawPasses(opacity,submit);
  gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
 }
 return {initializePasses,shadow,prepare,readyFor,queue,cancel,releaseSite,draw,advance(dt){elapsed+=dt;},previousWeight,finalHeight,offsetAt,heightAt,
  stride:(from,x,y,clearance)=>safeStride(rings,from,x,y,clearance,previousWeight(),heightAt),
  stats:()=>({lastBuild,pending:!!staging,workerBusy:busy,previousWeight:previousWeight(),
   bytes:rings.reduce((n,r)=>n+r.data.byteLength+r.indices.byteLength+(r.tree?.byteLength??0),0)}),
  waterlineAt:(x,y)=>meshHeight(rings,x,y,6),counts:()=>lastCounts};
}
