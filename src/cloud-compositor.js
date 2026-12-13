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
uniform sampler2D sceneDepth;
#include <planet-noise>
#include <cloud-volume>
void main(){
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
 }else outColor=cloudLayer(camera,ray,surface);
}
`;
const combine=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D sceneColor,volume;
uniform float exposure;
void main(){
 vec3 display=texture(sceneColor,uv).rgb;
 // Convert the existing tone-mapped display color back to radiance
 // before applying the premultiplied cloud radiance and extinction.
 vec3 mapped=pow(display,vec3(2.2));
 vec3 base=mapped/max(vec3(.006),1.-mapped);
 vec4 cloud=texture(volume,uv);
 vec3 c=(cloud.rgb+base*(1.-cloud.a))*max(.001,exposure);
 outColor=vec4(pow(clamp(c/(1.+c),0.,1.),vec3(1./2.2)),1.);
}
`;
export function makeCloudCompositor(gl,program,expand){
 const cloud=program(vertex,expand(cloudBase)),final=program(vertex,combine);
 const c=Object.fromEntries(['sceneDepth','viewport','camera','rightDir','upDir','forwardDir','sun','lens','seconds','weather','groundMix','seed','cloudSteps','windScale','diagnostic'].map(k=>[k,gl.getUniformLocation(cloud,k)]));
 const f=Object.fromEntries(['sceneColor','volume','exposure'].map(k=>[k,gl.getUniformLocation(final,k)]));
 const baseFbo=gl.createFramebuffer(),cloudFbo=gl.createFramebuffer();
 const color=gl.createTexture(),depth=gl.createTexture(),volume=gl.createTexture();
 let dims='',size=[0,0];
 function texture(tex,w,h,format,internal,type,filter){
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,null);
  for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,filter);
  for(const name of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,name,gl.CLAMP_TO_EDGE);
 }
 function setup(w,h,cw,ch){
  const key=[w,h,cw,ch].join('x');
  if(key===dims)return;
  dims=key;size=[cw,ch];
  gl.activeTexture(gl.TEXTURE0);
  texture(color,w,h,gl.RGBA,gl.RGBA8,gl.UNSIGNED_BYTE,gl.NEAREST);
  texture(depth,w,h,gl.DEPTH_COMPONENT,gl.DEPTH_COMPONENT24,gl.UNSIGNED_INT,gl.NEAREST);
  texture(volume,cw,ch,gl.RGBA,gl.RGBA8,gl.UNSIGNED_BYTE,gl.LINEAR);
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
 function end({w,h,cw,ch,sun,camera,rightDir,upDir,forwardDir,seed,weather,lens,seconds,groundMix,cloudSteps,exposure,wind,diagnostic=0}){
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER,cloudFbo);gl.viewport(0,0,cw,ch);
  gl.useProgram(cloud);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(c.sceneDepth,0);
  gl.uniform2f(c.viewport,w,h);gl.uniform1ui(c.seed,seed);gl.uniform1i(c.cloudSteps,cloudSteps);gl.uniform1i(c.diagnostic,diagnostic);
  for(const [k,v] of Object.entries({camera,rightDir,upDir,forwardDir,sun}))gl.uniform3fv(c[k],v);
  for(const [k,v] of Object.entries({weather,lens,seconds,groundMix}))gl.uniform1f(c[k],v);
  gl.uniform1f(c.windScale,wind);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
  gl.useProgram(final);gl.uniform1f(f.exposure,exposure);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,color);gl.uniform1i(f.sceneColor,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,volume);gl.uniform1i(f.volume,1);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
 }
 function centerPixel(){
  const data=new Uint8Array(4),prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,cloudFbo);
  gl.readPixels(Math.floor(size[0]/2),Math.floor(size[1]/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior);
  return {size:[...size],rgba:[...data]};
 }
 return {begin,end,centerPixel};
}
