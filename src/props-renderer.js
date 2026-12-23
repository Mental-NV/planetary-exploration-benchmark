import {dot,cross,unit} from './world.js';
import {shapes,visibleAt,propBands,scatterSurface,rebaseSurface,makePropCellCache,makePropMesh} from './surface-props.js';
import {trees,saplings} from './tree-mesh.js';
import {groundCover} from './ground-cover.js';
const rock=k=>k==='stone'||k==='riverRock';
const qualityCount=(item,preset)=>preset==='low'?item.lowCount:preset==='medium'?item.midCount:item.count;

// Draw wakes only for rocks in the visible instance prefix. Fade them at
// the distance limit and before a denser reach can replace the last slot.
export function selectWakes(rocks,count,camera,density,out){
 const near=[];
 for(let i=0;i<count*6;i+=6){
  if(rocks[i+5]>density)continue;
  const d=Math.hypot(rocks[i]-camera[0],rocks[i+1]-camera[1],rocks[i+2]-camera[2]);
  if(d<80)near.push({i,d});
 }
 near.sort((a,b)=>a.d-b.d);
 const n=Math.min(near.length,out.length/4),limit=near[n]?.d??80;
 for(let j=0;j<n;j++){
  const {i,d}=near[j];
  out[4*j]=rocks[i];out[4*j+1]=rocks[i+1];out[4*j+2]=rocks[i+3];
  out[4*j+3]=Math.min(1,(limit-d)/18);
 }
 return n;
}
// Keep each preset as a prefix so shadows can still draw it in one call.
export function packPropBatches(data,kind){
 const lower=kind==='grass'?.32:.48,mid=.72;
 const ordered=new Float32Array(data.length);
 const size=groundCover.includes(kind)?48:saplings.includes(kind)?84:rock(kind)?128:256;
 const groups=[new Map(),new Map(),new Map()];
 for(let i=0;i<data.length;i+=6){
  const lane=data[i+5]<lower?0:data[i+5]<mid?1:2,bins=groups[lane];
  const x=data[i],y=data[i+1],z=data[i+2];
  const key=Math.floor(x/size)+','+Math.floor(y/size);
  let group=bins.get(key);
  if(!group)bins.set(key,group={offsets:[],min:[x,y,z],max:[x,y,z],size:0});
  group.offsets.push(i);group.size=Math.max(group.size,data[i+3]);
  group.min[0]=Math.min(group.min[0],x);group.min[1]=Math.min(group.min[1],y);group.min[2]=Math.min(group.min[2],z);
  group.max[0]=Math.max(group.max[0],x);group.max[1]=Math.max(group.max[1],y);group.max[2]=Math.max(group.max[2],z);
 }
 let pos=0,lowCount=0,midCount=0;
 const batches=[];
 for(let lane=0;lane<groups.length;lane++){
  for(const group of groups[lane].values()){
   const center=group.min.map((x,j)=>(x+group.max[j])*.5);
   // Maximum current mesh radius with wind set to the UI limit of 4.
   const radius=Math.hypot(...group.max.map((x,j)=>x-center[j]))+group.size*1.52+.03;
   batches.push({center,radius,offset:pos/6,count:group.offsets.length});
   for(const i of group.offsets){ordered.set(data.subarray(i,i+6),pos);pos+=6;}
  }
  if(lane===0)lowCount=pos/6;
  if(lane===1)midCount=pos/6;
 }
 return {ordered,batches,lowCount,midCount};
}
const treeForm=`
vec3 shape(vec3 p,float variation){
 float phase=variation*47.;
 float width=.94+.19*sin(phase);
 p.xy*=width;
 p.x+=.064*sin(phase*1.83)*p.z*p.z;
 p.y+=.045*cos(phase*.93)*p.z;
 return p;
}`;
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 material;
layout(location=3) in vec3 center;
layout(location=4) in vec3 instance;
layout(location=5) in float rootDelta;
uniform float previousWeight;
uniform vec3 cameraLocal, rightLocal, upLocal, forwardLocal, sunLocal;
uniform vec2 projection;
uniform float time, maxRange,density,windScale;
uniform int organic;
uniform highp sampler2D shadowDepth;
uniform mat3 shadowBasis;
uniform vec3 shadowOrigin;
uniform float shadowSpan;
out vec3 litColor;
out float distanceToEye;
out vec3 localPoint;
flat out float bark;
flat out float rangeLimit;
${treeForm}
void main(){
 float yaw=instance.y,len=instance.x,rnd=instance.z;
 mat2 rotate=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
 vec3 plant=organic==2?shape(position,rnd):position;
 vec3 model=vec3(rotate*plant.xy,plant.z);
 if(organic==1||organic==2){
  // Variation is seeded from the persistent planet cell, unlike local
  // instance positions which change with every terrain replacement.
  float wind=sin(time*2.7+rnd*15.)+.26*sin(time*5.7+rnd*5.);
  float flex=organic==2?.21:1.;
  model.xy+=vec2(.042,.023)*model.z*model.z*wind*windScale*flex;
 }
 vec3 p=center+vec3(0.,0.,previousWeight*rootDelta)+model*len-cameraLocal;
 float z=dot(forwardLocal,p);
 distanceToEye=length(p);
 vec3 n=vec3(rotate*normal.xy,normal.z);
 float day=smoothstep(-.16,.14,sunLocal.z);
 float cosine=dot(n,sunLocal);
 bark=organic==3?2.:organic==2?(material.r>material.g?1.:-1.):0.;
 localPoint=position*len+vec3(rnd*31.);
 float back=organic==0||bark>0.?0.:.38*max(0.,-cosine);
 float light=.06+day*(.31+.79*max(0.,cosine)+back);
 // Small plants sit beneath the same canopy that shades their roots.
 // Sample per vertex so a tuft only pays for its blades, independent
 // of the number of pixels it covers in a close pass.
 if(shadowSpan>0.&&organic!=2&&distanceToEye<130.){
  vec3 q=transpose(shadowBasis)*(p+cameraLocal-shadowOrigin)/(2.*shadowSpan)+.5;
  float rim=max(max(abs(q.x-.5),abs(q.y-.5)),abs(q.z-.5));
  float blocked=step(textureLod(shadowDepth,q.xy,0.).x+.0012,q.z);
  light*=1.-.53*blocked*(1.-smoothstep(.38,.49,rim))*(1.-smoothstep(80.,130.,distanceToEye));
 }
 vec3 tint=organic==0?vec3(1.):vec3(1.+.21*sin(32.*rnd),1.,1.+.22*cos(26.*rnd));
 if(organic==3){
  tint=mix(vec3(.79,.81,.82),vec3(1.48,1.04,.71),fract(rnd*17.));
  light*=.38+.62*smoothstep(-.02,.35,position.z);
 }
 litColor=tint*material*material*light*(.86+.44*fract(rnd*13.));
 gl_Position=vec4(dot(rightLocal,p)*projection.x,dot(upLocal,p)*projection.y,
                 z-.02,z);
 rangeLimit=maxRange*(.84+.16*fract(rnd*23.));
 if(length(center-cameraLocal)>rangeLimit+1.52*len||rnd>density)gl_Position=vec4(3.,3.,3.,1.);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 litColor;
in float distanceToEye;
in vec3 localPoint;
flat in float bark;
flat in float rangeLimit;
out vec4 outColor;
#include <scene-output>
float grain(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 h=fract(dot(i,vec2(.1031,.13787))+vec4(0.,.1031,.13787,.24097));
 h=fract(937.13*h*h*(h+17.27));
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
 gl_FragDepth=log2(1.+1./gl_FragCoord.w)/25.;
 vec3 c=litColor;
 if(bark>1.5){
  if(distanceToEye<92.){
   vec2 xy=localPoint.xy+vec2(.43,-.67)*localPoint.z;
   float stain=grain(2.4*xy);
   float chip=grain(18.*xy+stain);
   float vein=grain(vec2(xy.x*1.7,localPoint.z*13.+xy.y*2.+stain+chip*.33));
   float grit=grain(124.*xy);
   float light=.18+.49*stain+.42*chip+.49*grit+.29*vein;
   c*=mix(1.,light,1.-smoothstep(28.,92.,distanceToEye));
  }
 }else if(bark>0.&&distanceToEye<36.){
  vec3 p=localPoint;
  vec2 uv=vec2(p.x*21.+p.y*12.,p.z*2.7);
  float warp=grain(p.xz*4.3);
  float groove=grain(uv+warp);
  float chips=grain(uv*vec2(4.,8.)-warp);
  float strip=grain(vec2(p.y*42.-p.x*16.,p.z*3.)+warp);
  float light=.20+.58*groove+.39*chips+.37*strip;
  c*=mix(1.,light,1.-smoothstep(10.,36.,distanceToEye));
 }else if(bark<0.&&distanceToEye<65.){
  float nearby=1.-smoothstep(18.,65.,distanceToEye);
  vec3 p=localPoint;
  float canopy=grain((p.xy+p.z*vec2(.36,.67))*6.);
  float leaves=grain((p.xz-p.y*vec2(.67,.92))*19.);
  float cover=.57*canopy+.43*leaves;
  if(cover<.36*nearby)discard;
  c*=mix(1.,.34+.95*canopy+.51*leaves,nearby);
 }
 c=mix(c,vec3(.18,.32,.49),1.-exp(-distanceToEye/25500.));
 float fade=1.-smoothstep(rangeLimit*.76,rangeLimit,distanceToEye);
 float threshold=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(fade<=threshold)discard;

 outColor=vec4(sceneOutput(c),1.);
}`;
const shadowVS=`#version 300 es
layout(location=0) in vec3 position;
layout(location=3) in vec3 center;
layout(location=4) in vec3 instance;
layout(location=5) in float rootDelta;
uniform float previousWeight;
uniform mat3 lightBasis;
uniform vec3 origin;
uniform float span, density;
uniform bool tree;
${treeForm}
void main(){
 float a=instance.y;
 vec3 model=tree?shape(position,instance.z):position;
 vec3 p=center+vec3(0.,0.,previousWeight*rootDelta)+instance.x*vec3(mat2(cos(a),sin(a),-sin(a),cos(a))*model.xy,model.z);
 gl_Position=vec4(transpose(lightBasis)*(p-origin)/span,1.);
 if(instance.z>density)gl_Position=vec4(3.,3.,3.,1.);
}`;
const shadowFS=`#version 300 es
precision highp float;
void main(){}
`;
const SHADOW_SIZE=512, SHADOW_SPAN=160;
export function makePropsRenderer(gl,makeProgram,terrain){
 const p=makeProgram(vs,fs),u=Object.fromEntries(['previousWeight','cameraLocal','rightLocal','upLocal','forwardLocal','sunLocal','projection','time','maxRange','organic','density','windScale'].map(k=>[k,gl.getUniformLocation(p,k)]));
 for(const name of ['shadowDepth','shadowBasis','shadowOrigin','shadowSpan'])u[name]=gl.getUniformLocation(p,name);
 function pointInstances(start){
  for(let i=3;i<=5;i++)gl.vertexAttribPointer(i,i===5?1:3,gl.FLOAT,false,28,28*start+12*(i-3));
 }
 const items=shapes.map(k=>{
  const vao=gl.createVertexArray(),geometry=gl.createBuffer(),instances=gl.createBuffer(),mesh=makePropMesh(k);
  const detail=trees.includes(k)?makePropMesh(k,true):new Float32Array();
  const data=new Float32Array(mesh.length+detail.length);
  data.set(mesh);data.set(detail,mesh.length);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,geometry);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,12*i);}
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  for(let i=3;i<=5;i++){gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1);}
  pointInstances(0);
  gl.bindVertexArray(null);
  return {k,vao,instances,vertices:mesh.length/9,detail:detail.length/9,count:0,groups:[]};
 });
 const shadowProgram=makeProgram(shadowVS,shadowFS);
 const shadowU=Object.fromEntries(['previousWeight','lightBasis','origin','span','density','tree'].map(k=>[k,gl.getUniformLocation(shadowProgram,k)]));
 const depth=gl.createTexture(),shadowFbo=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,depth);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHADOW_SIZE,SHADOW_SIZE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindTexture(gl.TEXTURE_2D,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 const shadowReady=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 let shadowCache=null;
 let prepared=null,siteSeed=0,sampleHeight=null;
 const rocks=items.find(item=>item.k==='riverRock');
 const sources={data:new Float32Array(8*4),count:0};
 function wakes(frame,camera,alt,density,preset){
  if(!frame||prepared!==frame||alt>=80||density<=0||!rocks.count)return null;
  sources.count=selectWakes(rocks.ordered,qualityCount(rocks,preset),camera,density,sources.data);
  return sources;
 }
 const anchors={},pending=new Map(),cells=makePropCellCache();
 let rendered={draws:0,triangles:0,instances:0};
 function upload(values,kinds){
  shadowCache=null;
  for(const item of items){
   if(!kinds.includes(item.k))continue;
   const data=values[item.k];item.count=data.length/6;
   const {ordered,batches,lowCount,midCount}=packPropBatches(data,item.k);
   if(item===rocks)rocks.ordered=ordered;
   item.groups=batches;item.lowCount=lowCount;item.midCount=midCount;
   const packed=new Float32Array(item.count*7);
   const moving=terrain.previousWeight()>0;
   for(let j=0;j<item.count;j++){
    for(let k=0;k<6;k++)packed[j*7+k]=ordered[j*6+k];
    if(moving)packed[j*7+6]=terrain.offsetAt(ordered[j*6],ordered[j*6+1]);
   }
   if(moving)for(const group of batches)group.radius+=2;
   gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);gl.bufferData(gl.ARRAY_BUFFER,packed,gl.STATIC_DRAW);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
 }
 function releaseSite(){
  if(!prepared)return;
  prepared=null;sampleHeight=null;pending.clear();cells.clear();shadowCache=null;
  rocks.ordered=null;
  for(const key of Object.keys(anchors))delete anchors[key];
  for(const item of items){
   item.count=item.lowCount=item.midCount=0;item.groups=[];
   gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);gl.bufferData(gl.ARRAY_BUFFER,0,gl.STATIC_DRAW);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
 }
 function setSite(frame,seed,meshHeight,anchor=[0,0],staged=null){
  if(prepared===frame)return;
  prepared=frame;siteSeed=seed;sampleHeight=meshHeight;
  pending.clear();
  const site=rebaseSurface(frame,seed,meshHeight,anchor,cells,staged);
  Object.assign(anchors,site.anchors);
  upload(site.values,shapes);
  return site.sources;
 }
 function refresh(frame,local,alt){
  for(const [key,def] of Object.entries(propBands)){
   if(alt>visibleAt[def.kinds[0]]*.86)continue;
   if(Math.hypot(local[0]-anchors[key][0],local[1]-anchors[key][1])<def.step)continue;
   const label={frame,anchor:[Math.round(local[0]/def.step)*def.step,Math.round(local[1]/def.step)*def.step]};
   if(pending.has(key)){pending.get(key).anchor=label.anchor;continue;}
   pending.set(key,label);
   const build=()=>{
    if(prepared!==label.frame||pending.get(key)!==label)return;
    pending.delete(key);anchors[key]=label.anchor;
    upload(scatterSurface(frame,siteSeed,sampleHeight,label.anchor,[key],cells),def.kinds);
   };
   if(window.requestIdleCallback)requestIdleCallback(build,{timeout:180});else setTimeout(build,0);
  }
 }
 function shadow({frame,cameraLocal,sun,alt,enabled,density,preset}){
  if(!shadowReady||!enabled||!frame||prepared!==frame||alt>=123||density===0)return null;
  const sunLocal=[dot(sun,frame.east),dot(sun,frame.north),dot(sun,frame.d)];
  if(sunLocal[2]<=.12)return null;
  const n=unit(sunLocal.map(v=>-Math.round(v*144)/144));
  const r=unit(cross([0,1,0],n)),up=cross(n,r);
  // Move by whole light-space texels, not continuously with the eye.
  // The larger XY increment avoids re-drawing casters on every walking step.
  const texel=2*SHADOW_SPAN/SHADOW_SIZE;
  const snap=(axis,step)=>Math.round(dot(cameraLocal,axis)/step)*step;
  const x=snap(r,texel*32),y=snap(up,texel*32),z=snap(n,texel*32);
  const origin=r.map((v,i)=>v*x+up[i]*y+n[i]*z);
  const basis=[...r,...up,...n],key=[...origin,...n,preset,density,terrain.previousWeight()].join(':');
  if(shadowCache?.key===key)return shadowCache;
  gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
  gl.viewport(0,0,SHADOW_SIZE,SHADOW_SIZE);gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(shadowProgram);
  gl.uniform1f(shadowU.previousWeight,terrain.previousWeight());
  gl.uniformMatrix3fv(shadowU.lightBasis,false,basis);gl.uniform3fv(shadowU.origin,origin);
  gl.uniform1f(shadowU.span,SHADOW_SPAN);gl.uniform1f(shadowU.density,density);
  let casters=0;
  for(const item of items){
   if(['grass','flower','reed'].includes(item.k))continue;
   const count=qualityCount(item,preset);
   if(!count)continue;
   gl.uniform1i(shadowU.tree,item.detail>0);
   gl.bindVertexArray(item.vao);gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);
   // A conservative sphere encloses the orthographic shadow volume.
   for(const group of item.groups){
    if(group.offset>=count)break;
    const [x,y,z]=group.center;
    if(Math.hypot(x-origin[0],y-origin[1],z-origin[2])>Math.sqrt(3)*SHADOW_SPAN+group.radius)continue;
    pointInstances(group.offset);
    gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,group.count);
    casters+=group.count;
   }
   pointInstances(0);
  }
  gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return shadowCache={key,depth,basis,origin,span:SHADOW_SPAN,casters};
 }
 function draw({frame,cameraLocal,right,up,forward,sun,lens,w,h,alt,seconds,enabled,density,wind,preset,shadow}){
  rendered={draws:0,triangles:0,instances:0};
  if(!enabled||prepared!==frame||!frame||alt>1400)return;
  const local=v=>[dot(v,frame.east),dot(v,frame.north),dot(v,frame.d)];
  refresh(frame,cameraLocal,alt);
  gl.useProgram(p);gl.enable(gl.DEPTH_TEST);
  gl.uniform1f(u.shadowSpan,shadow?.span??0);
  if(shadow){
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadow.depth);
   gl.uniform1i(u.shadowDepth,2);gl.uniformMatrix3fv(u.shadowBasis,false,shadow.basis);
   gl.uniform3fv(u.shadowOrigin,shadow.origin);
  }
  gl.uniform1f(u.previousWeight,terrain.previousWeight());
  gl.uniform3fv(u.cameraLocal,cameraLocal);
  for(const [k,v] of Object.entries({rightLocal:right,upLocal:up,forwardLocal:forward,sunLocal:sun}))gl.uniform3fv(u[k],local(v));
  const px=2*h/(w*lens),py=2/lens,nx=Math.hypot(1,px),ny=Math.hypot(1,py);
  const forwardLocal=local(forward), rightLocal=local(right), upLocal=local(up);
  gl.uniform2f(u.projection,px,py);gl.uniform1f(u.time,seconds);
  gl.uniform1f(u.density,density);gl.uniform1f(u.windScale,wind);
  for(const item of items){
   const range=visibleAt[item.k];
   const count=qualityCount(item,preset);
   if(!count||alt>range)continue;
   gl.bindVertexArray(item.vao);
   gl.uniform1i(u.organic,item.detail?2:rock(item.k)?3:item.k==='deadfall'?0:1);gl.uniform1f(u.maxRange,range);
   gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);
   const branchRange=(preset==='low'?54:preset==='medium'?94:145)*(saplings.includes(item.k)?.55:1);
   let start=-1,length=0,near=false;
   const flush=()=>{
    if(!length)return;
    pointInstances(start);
    gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,length);
    rendered.draws++;rendered.triangles+=item.vertices*length/3;rendered.instances+=length;
    if(near){
     gl.uniform1f(u.maxRange,branchRange);
     gl.drawArraysInstanced(gl.TRIANGLES,item.vertices,item.detail,length);
     rendered.draws++;rendered.triangles+=item.detail*length/3;
     gl.uniform1f(u.maxRange,range);
    }
    length=0;
   };
   for(const {center,radius,offset,count:batch} of item.groups){
    if(offset>=count)break;
    const x=center[0]-cameraLocal[0],y=center[1]-cameraLocal[1],z=center[2]-cameraLocal[2];
    const d2=x*x+y*y+z*z;
    if(d2>(range+radius)**2)continue;
    const depth=x*forwardLocal[0]+y*forwardLocal[1]+z*forwardLocal[2];
    const sideways=x*rightLocal[0]+y*rightLocal[1]+z*rightLocal[2];
    const vertical=x*upLocal[0]+y*upLocal[1]+z*upLocal[2];
    if(depth<=-radius||Math.abs(sideways*px)>depth+radius*nx||Math.abs(vertical*py)>depth+radius*ny)continue;
    const showDetail=item.detail>0&&d2<=(branchRange+radius)**2;
    if(length&&(offset!==start+length||near!==showDetail))flush();
    near=showDetail;
    if(!length)start=offset;
    length+=batch;
   }
   flush();
   pointInstances(0);
  }
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  if(shadow){gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);}
 }
 // Explicit QA readback only. Observe the instance buffers after packing,
 // including placements supplied by the terrain worker.
 function readInstances(radius){
  const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING),instances=[];
  try{
   for(const {k,count,instances:buffer} of items){
    if(!count)continue;
    const data=new Float32Array(count*7);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);
    for(let i=0;i<data.length;i+=7){
     if(data[i]**2+data[i+1]**2<=radius**2)instances.push([k,...data.subarray(i,i+6)]);
    }
   }
  }finally{gl.bindBuffer(gl.ARRAY_BUFFER,previous);}
  return instances;
 }
 return {setSite,releaseSite,shadow,wakes,draw,readInstances,counts:()=>rendered,anchors:()=>Object.fromEntries(Object.entries(anchors).map(([k,v])=>[k,[...v]]))};
}
