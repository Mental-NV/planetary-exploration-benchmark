import {dot} from './world.js';
import {makeVisibleStream} from './prop-visibility.js';
import {ridgeUniforms,ridgeReceiver} from './terrain-shadow.js';
import {cloudReceiver} from './cloud-shadow.js';
import {CONTACT_SPAN,SHADOW_SIZE,SHADOW_SPAN,shadowAxes,shadowTile,intersectsTile,contactCasters,propShadow,shadowUniforms} from './prop-shadow.js';
import {shapes,visibleAt,propBands,preloadAltitude,scatterSteps,rebaseSurface,makePropCellCache,makePropMesh} from './surface-props.js';
import {trees,saplings} from './tree-mesh.js';
import {groundCover} from './ground-cover.js';
const rock=k=>k==='stone'||k==='riverRock';
const materialKind=item=>item.detail?2:rock(item.k)?3:item.k==='deadfall'?0:1;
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
}
vec3 plantModel(vec3 position,mat2 rotate,int organic,float rnd,float time,float windScale){
 vec3 plant=organic==2?shape(position,rnd):position;
 vec3 model=vec3(rotate*plant.xy,plant.z);
 if(organic==1||organic==2){
  // Variation is seeded from the persistent planet cell.
  float wind=sin(time*2.7+rnd*15.)+.26*sin(time*5.7+rnd*5.);
  float flex=organic==2?.21:1.;
  model.xy+=vec2(.042,.023)*model.z*model.z*wind*windScale*flex;
 }
 return model;
}`;
// Each broadleaf detail triangle fans out from its bud at (0,0).
// The same local coordinates follow the deformed twig in both passes.
const sprayVertex=`
uniform highp int sprayStart;
out vec2 sprayUV;
flat out float spraySeed;
void setSpray(float rnd,vec3 color){
 spraySeed=-1.;sprayUV=vec2(0.);
 if(sprayStart<0||gl_VertexID<sprayStart||color.g<=color.r)return;
 int corner=gl_VertexID%3;
 sprayUV=corner==0?vec2(0.):vec2(corner==1?-.5:.5,1.);
 spraySeed=fract(rnd*17.+float(gl_VertexID/3)*.618034);
}`;
const sprayFragment=`
in vec2 sprayUV;
flat in float spraySeed;
// Return the signed margin, axial distance and signed offset from
// the midrib. Opposing blade pairs share the same tapered profile.
vec3 blade(vec2 p,vec2 a,vec2 b,float width){
 vec2 v=b-a;
 vec2 q=vec2(dot(p-a,v),dot(p-a,vec2(-v.y,v.x)))/dot(v,v);
 return vec3(4.*q.x*(1.-q.x)-abs(q.y)/width,q.x,q.y/width);
}
vec3 fuller(vec3 a,vec3 b){return a.x>b.x?a:b;}
vec3 spray(){
 vec2 p=sprayUV;
 float s=spraySeed-.5;
 p.x+=.12*s*p.y*p.y;
 float side=sign(p.x);
 p.x=abs(p.x);
 vec3 leaf=blade(p,vec2(0.,.56),vec2(0.,.99),.19);
 p.y+=side*(.028+.036*s);
 leaf=fuller(leaf,blade(p,vec2(0.,.12),vec2(.17,.48+.12*s),.16));
 leaf=fuller(leaf,blade(p,vec2(0.,.30),vec2(.26-.08*s,.68),.16));
 leaf=fuller(leaf,blade(p,vec2(0.,.50),vec2(.37,.91-.07*s),.15));
 return fuller(leaf,vec3(min(.4-40.*p.x,8.*(.68-p.y)),0.,0.));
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
uniform vec3 worldCamera,sun;
uniform mat3 tangentToWorld;
out vec3 litColor,shadowPoint,directColor,airLight;
out float receiveShadow;
out float distanceToEye;
out vec3 localPoint;
flat out float bark;
flat out float rangeLimit;
#include <atmosphere>
${treeForm}
${sprayVertex}
void main(){
 setSpray(instance.z,material);
 float yaw=instance.y,len=instance.x,rnd=instance.z;
 mat2 rotate=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
 vec3 model=plantModel(position,rotate,organic,rnd,time,windScale);
 vec3 p=center+vec3(0.,0.,previousWeight*rootDelta)+model*len-cameraLocal;
 float z=dot(forwardLocal,p);
 distanceToEye=length(p);
 vec3 n=vec3(rotate*normal.xy,normal.z);
 float day=smoothstep(-.16,.14,sunLocal.z);
 float cosine=dot(n,sunLocal);
 bark=organic==3?2.:organic==2?(material.r>material.g?1.:-1.):0.;
 localPoint=position*len+vec3(rnd*31.);
 bool leaf=organic==1&&material.g>material.r||bark<0.;
 // Thin foliage transmits light when seen against the sun. Wood and
 // stone keep a diffuse response even on their shaded side.
 float transmission=leaf?.31+.49*pow(max(0.,dot(normalize(p),sunLocal)),4.):0.;
 float direct=day*(.79*max(0.,cosine)+transmission*max(0.,-cosine));
 float ambient=.06+day*.31;
 shadowPoint=p+cameraLocal;
 receiveShadow=smoothstep(.12,.27,sunLocal.z)*(1.-smoothstep(80.,130.,distanceToEye));
 vec3 tint=organic==0?vec3(1.):vec3(1.+.21*sin(32.*rnd),1.,1.+.22*cos(26.*rnd));
 if(organic==3){
  tint=mix(vec3(.79,.81,.82),vec3(1.48,1.04,.71),fract(rnd*17.));
  tint*=.38+.62*smoothstep(-.02,.35,position.z);
 }
 vec3 albedo=tint*material*material*(.86+.44*fract(rnd*13.));
 // Haze changes slowly across a branch or stone. Evaluate one midpoint
 // per vertex and keep scattered light independent of material and shade.
 vec3 trans;
 airLight=airScatter(worldCamera,tangentToWorld*p/max(distanceToEye,.001),distanceToEye/6371000.,sun,1,trans);
 litColor=albedo*ambient*trans;
 directColor=albedo*direct*trans;
 gl_Position=vec4(dot(rightLocal,p)*projection.x,dot(upLocal,p)*projection.y,
                 z-.02,z);
 rangeLimit=maxRange*(.84+.16*fract(rnd*23.));
 if(length(center-cameraLocal)>rangeLimit+1.52*len||rnd>density)gl_Position=vec4(3.,3.,3.,1.);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 litColor,shadowPoint,directColor,airLight;
in float receiveShadow;
${propShadow}
${ridgeReceiver}
uniform vec3 sunLocal;
#include <cloud-layers>
${cloudReceiver}
uniform bool cloudy;
uniform vec3 worldCamera,sun;
uniform mat3 tangentToWorld;
in float distanceToEye;
in vec3 localPoint;
flat in float bark;
uniform highp int sprayStart;
flat in float rangeLimit;
out vec4 outColor;
#include <scene-output>
${sprayFragment}
float grain(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 h=fract(dot(i,vec2(.1031,.13787))+vec4(0.,.1031,.13787,.24097));
 h=fract(937.13*h*h*(h+17.27));
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
void main(){
 gl_FragDepth=log2(1.+1./gl_FragCoord.w)/25.;
 float blocked=0.;
 if(receiveShadow>0.)blocked=receiveShadow*foliageShadow(shadowPoint,.0024);
 // Preserve sky fill and reduce the direct beam under a canopy.
 float skyLight=1.;
 if(cloudy){
  vec3 rel=tangentToWorld*(shadowPoint-cameraLocal);
  skyLight-=.53*cloudMap(shadowUV(worldCamera,sun,rel),worldCamera+rel/6371000.,sun);
 }
 // A leaf's orientation has no bearing on the slope of the terrain
 // beneath it. Use the local horizontal for the terrain depth bias.
 float ridgeLight=1.-.62*ridgeShade(shadowPoint,vec3(0.,0.,1.),sunLocal,0.);
 vec3 c=litColor*mix(vec3(1.),vec3(.78,.84,.93),blocked)+directColor*(1.-.86*blocked)*skyLight*ridgeLight;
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
  if(spraySeed>=0.){
   vec3 leaf=spray();
   if(mix(1.,leaf.x,nearby)<0.)discard;
   float fold=.10*clamp(leaf.z*6.,-1.,1.);
   float midrib=1.-smoothstep(.018,.075,abs(leaf.z));
   float vein=abs(fract((leaf.y-.18*abs(leaf.z))*7.)-.5);
   float ribs=(1.-smoothstep(.01,.13,vein))*max(0.,leaf.x);
   float detail=(.31*midrib+.17*ribs)*(1.-smoothstep(4.,12.,distanceToEye));
   vec3 tint=mix(vec3(.64,.74,.72),vec3(1.16,1.05,.72),spraySeed);
   c*=mix(vec3(1.),tint+.58*max(0.,leaf.x)+fold+vec3(1.3,1.,.54)*detail,nearby);
  }else if(cover<(sprayStart>=0?.58:.36)*nearby)discard;
  c*=mix(1.,.34+.95*canopy+.51*leaves,nearby);
 }
 float fade=1.-smoothstep(rangeLimit*.76,rangeLimit,distanceToEye);
 float threshold=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(fade<=threshold)discard;
 c+=airLight;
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
uniform vec2 span;
uniform float density;
uniform int organic;
uniform float time,windScale;
layout(location=2) in vec3 material;
${treeForm}
${sprayVertex}
void main(){
 setSpray(instance.z,material);
 float a=instance.y;
 vec3 model=plantModel(position,mat2(cos(a),sin(a),-sin(a),cos(a)),organic,instance.z,time,windScale);
 vec3 p=center+vec3(0.,0.,previousWeight*rootDelta)+instance.x*model;
 gl_Position=vec4(transpose(lightBasis)*(p-origin)/span.xxy,1.);
 if(instance.z>density)gl_Position=vec4(3.,3.,3.,1.);
}`;
const shadowFS=`#version 300 es
precision highp float;
${sprayFragment}
void main(){
 if(spraySeed>=0.&&spray().x<0.)discard;
}
`;
export function makePropsRenderer(gl,makeProgram,terrain){
 const p=makeProgram(vs,fs),u=Object.fromEntries(['sprayStart','previousWeight','cameraLocal','rightLocal','upLocal','forwardLocal','sunLocal','projection','time','maxRange','organic','density','windScale','cloudy','reflectedSky','sun','tangentToWorld','worldCamera'].map(k=>[k,gl.getUniformLocation(p,k)]));
 const bindShadow=shadowUniforms(gl,p),bindRidge=ridgeUniforms(gl,p);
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
  const sprayStart=k==='broadleaf'||k==='youngBroadleaf'?mesh.length/9:-1;
  return {k,vao,instances,sprayStart,vertices:mesh.length/9,detail:detail.length/9,count:0,groups:[]};
 });
 const shadowProgram=makeProgram(shadowVS,shadowFS);
 const shadowU=Object.fromEntries(['sprayStart','previousWeight','lightBasis','origin','span','density','organic','time','windScale'].map(k=>[k,gl.getUniformLocation(shadowProgram,k)]));
 const closeBuffer=gl.createBuffer();
 const visibleBuffer=gl.createBuffer(),stream=makeVisibleStream();
 const depth=gl.createTexture(),shadowFbo=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,depth);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHADOW_SIZE*2,SHADOW_SIZE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.GEQUAL);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindTexture(gl.TEXTURE_2D,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 const shadowReady=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const shadowCache=[];
 let shadowDraws=0,shadowTriangles=0;
 let prepared=null,siteSeed=0,sampleHeight=null;
 const rocks=items.find(item=>item.k==='riverRock');
 const sources={data:new Float32Array(8*4),count:0};
 function wakes(frame,camera,alt,density,preset){
  if(!frame||prepared!==frame||alt>=80||density<=0||!rocks.count)return null;
  sources.count=selectWakes(rocks.ordered,qualityCount(rocks,preset),camera,density,sources.data);
  return sources;
 }
 const anchors={},pending=new Map(),cells=makePropCellCache();
 let rendered={draws:0,triangles:0,instances:0,uploadBytes:0};
 let initialized=false;
 function initializePasses(){
  if(initialized)return;
  initialized=true;
  // Match the real scene attachments and instance layout at startup.
  // A zero-size instance collapses its first triangle to one point.
  const {vao,instances}=items[0];
  gl.useProgram(p);gl.bindVertexArray(vao);gl.enable(gl.DEPTH_TEST);
  bindShadow(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  gl.bufferData(gl.ARRAY_BUFFER,28,gl.STATIC_DRAW);
  gl.drawArraysInstanced(gl.TRIANGLES,0,3,1);
  gl.bufferData(gl.ARRAY_BUFFER,0,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
 }
 function upload(values,kinds){
  shadowCache.length=0;
  for(const item of items){
   if(!kinds.includes(item.k))continue;
   const data=values[item.k];item.count=data.length/6;
   const {ordered,batches,lowCount,midCount}=packPropBatches(data,item.k);
   if(item===rocks)rocks.ordered=ordered;
   item.groups=batches;item.lowCount=lowCount;item.midCount=midCount;
   const packed=item.packed=new Float32Array(item.count*7);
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
  prepared=null;sampleHeight=null;pending.clear();cells.clear();shadowCache.length=0;
  rocks.ordered=null;
  stream.clear();
  gl.bindBuffer(gl.ARRAY_BUFFER,visibleBuffer);gl.bufferData(gl.ARRAY_BUFFER,0,gl.STREAM_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,closeBuffer);gl.bufferData(gl.ARRAY_BUFFER,0,gl.DYNAMIC_DRAW);
  for(const key of Object.keys(anchors))delete anchors[key];
  for(const item of items){
   item.count=item.lowCount=item.midCount=0;item.groups=[];item.packed=null;
   gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);gl.bufferData(gl.ARRAY_BUFFER,0,gl.STATIC_DRAW);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
 }
 function setSite(frame,seed,meshHeight,anchor=[0,0],staged=null,alt=0){
  if(prepared===frame)return;
  prepared=frame;siteSeed=seed;sampleHeight=meshHeight;
  pending.clear();
  const site=rebaseSurface(frame,seed,meshHeight,anchor,cells,staged,alt);
  Object.assign(anchors,site.anchors);
  upload(site.values,shapes);
  return site.sources;
 }
 function refresh(frame,local,alt){
  for(const [key,def] of Object.entries(propBands)){
   const queued=pending.get(key);
   // Start cold windows above the visible range. Fast descents can
   // otherwise reach the old edge while the first scan is still running.
   const current=anchors[key];
   if(alt>preloadAltitude(def)||(current&&Math.hypot(local[0]-current[0],local[1]-current[1])<def.step)){
    // A reversal can retire a partial scan. Keep the one scheduled
    // callback so repeated reversals cannot grow the work queue.
    if(queued){queued.anchor=null;queued.scan=null;}
    continue;
   }
   // A diagonal can cross a rounding boundary every few frames.
   // Keep working while this footprint would still cover the eye.
   if(queued?.anchor&&Math.hypot(local[0]-queued.anchor[0],local[1]-queued.anchor[1])<def.step)continue;
   const anchor=[Math.round(local[0]/def.step)*def.step,Math.round(local[1]/def.step)*def.step];
   if(queued){
    // Finish overlapping scans to seed the next one. Always discard
    // obsolete results before upload, even if the cache can use them.
    if(queued.scan&&Math.hypot(anchor[0]-queued.origin[0],anchor[1]-queued.origin[1])>def.extent)
     queued.scan=null;
    queued.anchor=anchor;
    continue;
   }
   const label={anchor,scan:null};
   pending.set(key,label);
   const schedule=()=>window.requestIdleCallback?requestIdleCallback(build,{timeout:16}):setTimeout(build,0);
   const build=deadline=>{
    if(prepared!==frame||pending.get(key)!==label)return;
    if(!label.anchor){pending.delete(key);return;}
    // Make progress even on a busy display. Only replace the visible
    // instances once the entire new footprint is ready.
    const until=performance.now()+Math.min(5,Math.max(3,deadline?.timeRemaining()??5));
    if(!label.scan){
     label.origin=label.anchor;
     label.scan=scatterSteps(frame,siteSeed,sampleHeight,label.origin,[key],cells);
    }
    do{
     const step=label.scan.next();
     if(step.done){
      if(label.anchor!==label.origin){label.scan=null;schedule();return;}
      pending.delete(key);
      anchors[key]=label.anchor;
      upload(step.value,def.kinds);
      return;
     }
    }while(performance.now()<until);
    schedule();
   };
   schedule();
  }
 }
 function shadow({frame,cameraLocal,sun,alt,enabled,density,preset,wind,seconds}){
  shadowDraws=shadowTriangles=0;
  if(!shadowReady||!enabled||!frame||prepared!==frame||alt>=123||density===0)return null;
  const sunLocal=[dot(sun,frame.east),dot(sun,frame.north),dot(sun,frame.d)];
  if(sunLocal[2]<=.12)return null;
  function tile(index,span){
   const axes=shadowAxes(sunLocal,span),basis=axes.flat();
   const origin=shadowTile(axes,cameraLocal,span);
   const id=[...axes[2],preset,density,terrain.previousWeight(),...origin].join(':');
   const cached=shadowCache[index],speed=index?wind:0,time=speed?seconds:0;
   const same=cached?.id===id;
   if(same&&cached.time===time&&cached.speed===speed)return cached;
   let ranges=null;
   if(index){
    if(same)ranges=cached.ranges;
    else{
     const close=contactCasters(items,axes,origin,item=>qualityCount(item,preset));
     gl.bindBuffer(gl.ARRAY_BUFFER,closeBuffer);gl.bufferData(gl.ARRAY_BUFFER,close.data,gl.DYNAMIC_DRAW);
     ranges=close.ranges;
    }
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
   gl.viewport(index*SHADOW_SIZE,0,SHADOW_SIZE,SHADOW_SIZE);
   gl.enable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);
   gl.scissor(index*SHADOW_SIZE,0,SHADOW_SIZE,SHADOW_SIZE);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(shadowProgram);
   gl.uniform1f(shadowU.previousWeight,terrain.previousWeight());
   gl.uniform1f(shadowU.time,time);gl.uniform1f(shadowU.windScale,speed);
   gl.uniformMatrix3fv(shadowU.lightBasis,false,basis);gl.uniform3fv(shadowU.origin,origin);
   gl.uniform2f(shadowU.span,span,SHADOW_SPAN);gl.uniform1f(shadowU.density,density);
   let casters=0;
   for(const item of items){
    if(!index&&['grass','flower','reed'].includes(item.k))continue;
    const count=qualityCount(item,preset);
    if(!count)continue;
    if(index&&!ranges.has(item))continue;
    gl.uniform1i(shadowU.organic,materialKind(item));
    gl.uniform1i(shadowU.sprayStart,item.sprayStart);
    gl.bindVertexArray(item.vao);gl.bindBuffer(gl.ARRAY_BUFFER,index?closeBuffer:item.instances);
    const vertices=item.vertices+(index?item.detail:0);
    for(const group of index?ranges.get(item):item.groups){
     if(!index&&group.offset>=count)break;
     if(!index&&!intersectsTile(group,axes,origin,span))continue;
     pointInstances(group.offset);
     gl.drawArraysInstanced(gl.TRIANGLES,0,vertices,group.count);
     shadowDraws++;shadowTriangles+=vertices*group.count/3;
     casters+=group.count;
    }
    if(index)gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);
    pointInstances(0);
   }
   gl.bindVertexArray(null);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   return shadowCache[index]={id,basis,origin,casters,ranges,time,speed};
  }
  const far=tile(0,SHADOW_SPAN),close=alt<32?tile(1,CONTACT_SPAN):null;
  return {depth,basis:far.basis,origin:far.origin,contact:close,casters:far.casters+(close?.casters??0)};
 }
 function draw({ridge,frame,cameraLocal,worldCamera,reflection,right,up,forward,sun,lens,w,h,alt,seconds,enabled,density,wind,preset,shadow}){
  rendered={draws:0,triangles:0,instances:0,uploadBytes:0};
  if(!enabled||prepared!==frame||!frame)return;
  refresh(frame,cameraLocal,alt);
  if(alt>1400)return;
  const local=v=>[dot(v,frame.east),dot(v,frame.north),dot(v,frame.d)];
  gl.useProgram(p);gl.enable(gl.DEPTH_TEST);
  bindShadow(shadow);bindRidge(ridge);
  gl.uniform1i(u.cloudy,!!reflection);
  gl.uniform1i(u.reflectedSky,4);
  gl.uniformMatrix3fv(u.tangentToWorld,false,[...frame.east,...frame.north,...frame.d]);
  gl.uniform3fv(u.worldCamera,worldCamera);gl.uniform3fv(u.sun,sun);
  if(reflection){
   gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,reflection);
  }
  gl.uniform1f(u.previousWeight,terrain.previousWeight());
  gl.uniform3fv(u.cameraLocal,cameraLocal);
  for(const [k,v] of Object.entries({rightLocal:right,upLocal:up,forwardLocal:forward,sunLocal:sun}))gl.uniform3fv(u[k],local(v));
  const px=2*h/(w*lens),py=2/lens;
  const forwardLocal=local(forward), rightLocal=local(right), upLocal=local(up);
  gl.uniform2f(u.projection,px,py);gl.uniform1f(u.time,seconds);
  gl.uniform1f(u.density,density);gl.uniform1f(u.windScale,wind);
  const ranges=[];
  for(const item of items){
   const range=visibleAt[item.k],count=qualityCount(item,preset);
   if(!count||alt>range)continue;
   const branchRange=(preset==='low'?54:preset==='medium'?94:145)*(saplings.includes(item.k)?.55:1);
   ranges.push({item,count,range,branchRange});
  }
  const visible=stream.collect(ranges,cameraLocal,forwardLocal,rightLocal,upLocal,px,py,density,terrain.previousWeight());
  rendered.uploadBytes=visible.data.byteLength;
  gl.bindBuffer(gl.ARRAY_BUFFER,visibleBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,visible.data,gl.STREAM_DRAW);
  for(const {item,range,branchRange,start,length,extra} of visible.batches){
   gl.bindVertexArray(item.vao);
   gl.uniform1i(u.sprayStart,item.sprayStart);
   gl.uniform1i(u.organic,materialKind(item));gl.uniform1f(u.maxRange,range);
   gl.bindBuffer(gl.ARRAY_BUFFER,visibleBuffer);
   pointInstances(start);
   gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,length);
   rendered.draws++;rendered.triangles+=item.vertices*length/3;rendered.instances+=length;
   if(extra){
    gl.uniform1f(u.maxRange,branchRange);
    pointInstances(start+length);
    gl.drawArraysInstanced(gl.TRIANGLES,item.vertices,item.detail,extra);
    rendered.draws++;rendered.triangles+=item.detail*extra/3;
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);
   pointInstances(0);
  }
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  if(reflection){gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,null);}
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
 }
 // Explicit QA readback only. Observe the instance buffers after packing,
 // including placements supplied by the terrain worker.
 function readInstances(radius,center=[0,0],includeOffset=false){
  const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING),instances=[];
  try{
   for(const {k,count,instances:buffer} of items){
    if(!count)continue;
    const data=new Float32Array(count*7);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.getBufferSubData(gl.ARRAY_BUFFER,0,data);
    for(let i=0;i<data.length;i+=7){
     if((data[i]-center[0])**2+(data[i+1]-center[1])**2<=radius**2)
      instances.push([k,...data.subarray(i,i+(includeOffset?7:6))]);
    }
   }
  }finally{gl.bindBuffer(gl.ARRAY_BUFFER,previous);}
  return instances;
 }
 return {initializePasses,setSite,releaseSite,shadow,wakes,draw,readInstances,counts:()=>rendered,shadowCounts:()=>({draws:shadowDraws,triangles:shadowTriangles}),anchors:()=>Object.fromEntries(Object.entries(anchors).map(([k,v])=>[k,v&&[...v]]))};
}
