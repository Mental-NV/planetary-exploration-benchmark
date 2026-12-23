import {cloudGrid,SKY_WIDTH,SKY_HEIGHT} from './cloud-shadow.js';
import {dot} from './world.js';

const vertex=`#version 300 es
out vec2 uv;
void main(){
 vec2 x=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 uv=x*.5+.5;gl_Position=vec4(x,0.,1.);
}
`;
const cloudBase=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 outColor;
uniform vec3 camera,rightDir,upDir,forwardDir,sun;
uniform vec2 viewport;
uniform float lens,seconds,weather,groundMix,windScale;
uniform uint seed;
uniform int cloudSteps,diagnostic;
uniform bool hemisphere;
uniform vec3 shadowEye;
uniform highp sampler2D sceneDepth;
#include <planet-noise>
#include <cloud-volume>
#include <atmosphere>
#include <scene-output>
${cloudGrid}
void main(){
 if(hemisphere){
  // Wrap the azimuth once around the local horizon. The specular
  // solar disc is evaluated separately against the water normal.
  vec2 angle=uv*vec2(6.283185307,1.570796327);
  vec3 ray=cos(angle.y)*(cos(angle.x)*rightDir+sin(angle.x)*upDir)+sin(angle.y)*forwardDir;
  vec3 sky=atmosphericLight(vec3(.0011,.0018,.0043),camera,ray,-1.,sun,8);
  vec4 clouds=cloudLayer(camera,ray,-1.);
  float shade=0.;
  if(weather>0.&&dot(shadowEye,sun)>-.003){
   mat3 axes=sunPlane(sun);
   vec2 cell=(vec2(fract(uv.x*2.),uv.y)-.5)*shadowCells-shadowOffset(shadowEye,axes);
   vec3 p=shadowEye+axes*vec3(cell*(shadowStep/6371000.),0.);
   vec2 exits=cloudExit(p,sun);
   float t=uv.x<.5?exits.x:exits.y;
   vec3 q=windPoint(p+sun*t);
   shade=1.-exp(-.86*cloudDensity(q,cloudCover(q),true,.00015));
  }
  outColor=vec4(sqrt(clamp((clouds.rgb+(1.-clouds.a)*sky)*.25,0.,1.)),shade);
  return;
 }
 vec2 rel=(uv-.5)*vec2(viewport.x/viewport.y,1.);
 vec3 ray=normalize(forwardDir+(rel.x*rightDir+rel.y*upDir)*lens);
 float surface=hit(camera,ray,1.).x;
 float depth=texture(sceneDepth,uv).r;
 if(depth<.99999){
  // Surface and vegetation share logarithmic camera depth. Convert the
  // projected distance back to a ray length in planet radii.
  float z=exp2(depth*25.)-1.;
  float geom=z/(6371000.*max(.05,dot(ray,forwardDir)));
  surface=surface>0.?mix(surface,geom,smoothstep(.15,.80,groundMix)):geom;
 }
 if(diagnostic==1||diagnostic==2){
  vec4 limits=cloudIntervals(camera,ray,surface);
  float span=limits.y-limits.x-(diagnostic==2?limits.w-limits.z:0.);
  float q=floor(max(0.,span)*63710.+.5);
  outColor=vec4(floor(q/256.)/255.,mod(q,256.)/255.,surface>0.?1.:0.,1.);
 }else{
  vec4 cloud=cloudLayer(camera,ray,surface);
  outColor=vec4(sceneOutput(cloud.rgb),cloud.a);
 }
}
`;
const combine=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform highp sampler2D sceneDepth,sceneColor,volume;
uniform float exposure;
uniform bool cloudy,hdr;
uniform vec3 eyeInView;
uniform vec2 rayScale;
#include <cloud-layers>
vec3 radiance(vec2 at){
 vec3 c=texture(sceneColor,at).rgb;
 return hdr?c:c*c*4.;
}
vec4 readCloud(vec2 at){
 vec4 c=texture(volume,at);
 // Decode before interpolation in the 8-bit path. Opacity stays linear.
 if(!hdr)c.rgb=c.rgb*c.rgb*4.;
 return c;
}
float depthWeight(float dz){
 // A difference of .04 in logarithmic depth doubles the range.
 return (1.-smoothstep(.012,.04,dz))/(1.+dz*dz*24000.);
}
// Integrate a small tent around the nearest volume sample, weighting each
// ray by the depth used for its march. If all taps missed a fine
// silhouette, use the closest depth match.
vec4 filteredCloud(){
 vec2 size=vec2(textureSize(volume,0)),p=uv*size-.5;
 float center=texture(sceneDepth,uv).r;
 // A narrow branch can miss all nine low-resolution rays. If the eye
 // and the full-resolution hit both lie inside the inner sphere, their
 // entire segment is below the cloud layer, regardless of nearby sky.
 if(center<.99999&&dot(eyeInView,eyeInView)<cloudInner*cloudInner){
  float z=(exp2(center*25.)-1.)/6371000.;
  vec3 hit=eyeInView+z*vec3((uv-.5)*rayScale,1.);
  if(dot(hit,hit)<cloudInner*cloudInner)return vec4(0.);
 }
 vec4 sum=vec4(0.),best=vec4(0.),wide=vec4(0.);
 float total=0.,nearest=2.,support=0.;
 for(int i=0;i<9;i++){
  vec2 tap=floor(p+.5)+vec2(i%3-1,i/3-1),at=(tap+.5)/size;
  // Cap the centre of the tent so a single jittered ray cannot
  // dominate. The outer taps still fade to zero as the window moves.
  vec2 weight=min(vec2(.90),1.5-abs(tap-p));
  float dz=abs(texture(sceneDepth,at).r-center);
  float gate=depthWeight(dz);
  float w=weight.x*weight.y*gate;
  vec4 c=readCloud(at);
  if(dz<nearest){best=c;nearest=dz;}
  sum+=c*w;total+=w;
  float broad=gate*min(1.,2.5-length(tap-p));
  wide+=c*broad;support+=broad;
 }
 // A crest may leave only one or two rays on the correct side. Include
 // adjacent rays from that face to avoid exposing a single jitter phase.
 if(total<3.){
  float gain=1.-smoothstep(1.,3.,total);
  // Complete a 5 by 5 window. Its outer weights reach zero before
  // the next change of centre, including on diagonal silhouettes.
  for(int i=0;i<16;i++){
   vec2 stepDir=i<10?vec2(i%5-2,i<5?2.:-2.):vec2(i<13?2.:-2.,(i-10)%3-1);
   vec2 tap=floor(p+.5)+stepDir,at=(tap+.5)/size;
   float dz=abs(texture(sceneDepth,at).r-center);
   float w=max(0.,2.5-length(tap-p))*depthWeight(dz);
   vec4 c=readCloud(at);
   if(dz<nearest){best=c;nearest=dz;}
   wide+=c*w;support+=w;
  }
  sum+=gain*wide;total+=gain*support;
 }
 return total>.002?sum/total:best;
}
void main(){
 vec4 cloud=cloudy?filteredCloud():vec4(0.);
 vec3 base=radiance(uv);
 vec2 d=2./vec2(textureSize(sceneColor,0));
 vec3 bloom=vec3(0.);
 for(int i=0;i<4;i++){
  vec2 offset=i<2?vec2(d.x,0.):vec2(0.,d.y);
  bloom+=max(vec3(0.),radiance(uv+offset*((i&1)==0?1.:-1.))-1.);
 }
 vec3 c=(cloud.rgb+(base+.009*bloom)*(1.-cloud.a))*max(.001,exposure);
 outColor=vec4(pow(max(c,vec3(0.))/(1.+max(c,vec3(0.))),vec3(1./2.2)),1.);
}
`;
export function makeCloudCompositor(gl,program,expand,hdr){
 const cloud=program(vertex,expand(cloudBase)),final=program(vertex,combine);
 const c=Object.fromEntries(['hemisphere','shadowEye','cloudFootprint','sceneDepth','viewport','camera','rightDir','upDir','forwardDir','sun','lens','seconds','weather','groundMix','seed','cloudSteps','windScale','diagnostic'].map(k=>[k,gl.getUniformLocation(cloud,k)]));
 const f=Object.fromEntries(['sceneColor','volume','sceneDepth','exposure','hdr','cloudy','eyeInView','rayScale'].map(k=>[k,gl.getUniformLocation(final,k)]));
 const baseFbo=gl.createFramebuffer(),cloudFbo=gl.createFramebuffer();
 const color=gl.createTexture(),depth=gl.createTexture(),volume=gl.createTexture();
 let dims='',size=[0,0],packedVolume=false;
 function texture(tex,w,h,format,internal,type,filter){
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,null);
  for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,filter);
  for(const name of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,name,gl.CLAMP_TO_EDGE);
 }
 // Fixed-size, linearly filtered radiance shared by every water pixel.
 const sky=gl.createTexture(),skyFbo=gl.createFramebuffer();
 gl.activeTexture(gl.TEXTURE0);
 texture(sky,SKY_WIDTH,SKY_HEIGHT,gl.RGBA,gl.RGBA8,gl.UNSIGNED_BYTE,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
 gl.bindTexture(gl.TEXTURE_2D,null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,skyFbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sky,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Reflected sky framebuffer incomplete');
 // Prepare the RGBA8 pipeline before the first crossing of 13 km.
 // Vertex IDs 3, 4 and 5 all map to the same corner, writing no pixels.
 gl.useProgram(cloud);gl.drawArrays(gl.TRIANGLES,3,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 function reflectSky({frame,camera,shadowEye,sun,seed,weather,seconds,cloudSteps,wind}){
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER,skyFbo);gl.viewport(0,0,SKY_WIDTH,SKY_HEIGHT);
  gl.useProgram(cloud);gl.uniform1i(c.hemisphere,1);
  gl.uniform3fv(c.shadowEye,shadowEye);
  gl.uniform3fv(c.rightDir,frame.east);gl.uniform3fv(c.upDir,frame.north);gl.uniform3fv(c.forwardDir,frame.d);
  gl.uniform3fv(c.camera,camera);gl.uniform3fv(c.sun,sun);
  gl.uniform1ui(c.seed,seed);gl.uniform1i(c.cloudSteps,cloudSteps);
  gl.uniform1f(c.weather,weather);gl.uniform1f(c.seconds,seconds);gl.uniform1f(c.windScale,wind);
  gl.uniform1f(c.cloudFootprint,0);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.uniform1i(c.hemisphere,0);
  return sky;
 }
 function setup(w,h,cw,ch){
  const key=[w,h,cw,ch].join('x');
  if(key===dims)return;
  dims=key;size=[cw,ch];
  gl.activeTexture(gl.TEXTURE0);
  const format=hdr?gl.RGBA16F:gl.RGBA8,type=hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;
  texture(color,w,h,gl.RGBA,format,type,gl.NEAREST);
  texture(depth,w,h,gl.DEPTH_COMPONENT,gl.DEPTH_COMPONENT24,gl.UNSIGNED_INT,gl.NEAREST);
  texture(volume,cw,ch,gl.RGBA,format,type,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,baseFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Base framebuffer incomplete');
  gl.bindFramebuffer(gl.FRAMEBUFFER,cloudFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,volume,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cloud framebuffer incomplete');
 }
 function begin(w,h,factor){
  const cw=Math.max(1,Math.floor(w*factor)),ch=Math.max(1,Math.floor(h*factor));
  setup(w,h,cw,ch);gl.bindFramebuffer(gl.FRAMEBUFFER,baseFbo);
  gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
  return [cw,ch];
 }
 function end({alt,w,h,cw,ch,sun,camera,rightDir,upDir,forwardDir,seed,weather,lens,seconds,groundMix,cloudSteps,exposure,wind,diagnostic=0}){
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  if(weather>0){
   packedVolume=!hdr&&diagnostic===0;
   gl.bindFramebuffer(gl.FRAMEBUFFER,cloudFbo);gl.viewport(0,0,cw,ch);
   gl.useProgram(cloud);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(c.sceneDepth,0);
   gl.uniform2f(c.viewport,w,h);gl.uniform1ui(c.seed,seed);gl.uniform1i(c.cloudSteps,cloudSteps);gl.uniform1i(c.diagnostic,diagnostic);
   for(const [k,v] of Object.entries({camera,rightDir,upDir,forwardDir,sun}))gl.uniform3fv(c[k],v);
   for(const [k,v] of Object.entries({weather,lens,seconds,groundMix}))gl.uniform1f(c[k],v);
   gl.uniform1f(c.cloudFootprint,alt*lens/h);gl.uniform1f(c.windScale,wind);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.useProgram(final);gl.uniform1f(f.exposure,exposure);
  gl.uniform1i(f.hdr,hdr);gl.uniform1i(f.cloudy,weather>0);
  gl.uniform3f(f.eyeInView,dot(camera,rightDir),dot(camera,upDir),dot(camera,forwardDir));
  gl.uniform2f(f.rayScale,lens*w/h,lens);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(f.sceneDepth,2);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);gl.uniform1i(f.sceneColor,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,volume);gl.uniform1i(f.volume,1);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
 }
 function centerPixel(){
  const data=hdr?new Float32Array(4):new Uint8Array(4),prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,cloudFbo);
  gl.readPixels(Math.floor(size[0]/2),Math.floor(size[1]/2),1,1,gl.RGBA,hdr?gl.FLOAT:gl.UNSIGNED_BYTE,data);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior);
  const rgba=hdr?Array.from(data,v=>Math.round(255*Math.min(1,v))):[...data];
  if(packedVolume)for(let k=0;k<3;k++)rgba[k]=Math.min(255,Math.round(4*rgba[k]**2/255));
  return {size:[...size],rgba};
 }
 return {begin,end,centerPixel,reflectSky};
}
