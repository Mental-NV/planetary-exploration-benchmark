import {unit,dot,cross} from './world.js';

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in float oldHeightDelta;
uniform mat3 lightAxes;
uniform vec3 origin;
uniform float previousWeight;
void main(){
 vec3 p=position+vec3(0.,0.,previousWeight*oldHeightDelta);
 gl_Position=vec4(transpose(lightAxes)*(p-origin)/vec3(7200.,7200.,24000.),1.);
}`;
const fragment=`#version 300 es
precision highp float;
void main(){}`;

// Move by whole blocks of 64 texels in the light's frame. Rounding
// east/north instead shifts the grid under stationary receivers.
export function ridgeAnchor(axes,camera){
 const steps=axes.map(([x,y])=>Math.round((x*camera[0]+y*camera[1])/900)*900);
 return [0,1,2].map(i=>axes.reduce((v,axis,k)=>v+axis[i]*steps[k],0));
}

export function ridgeUniforms(gl,program){
 const u=Object.fromEntries(['ridgeDepth','ridgeOrigin','ridgeBasis','ridgeEnabled']
  .map(k=>[k,gl.getUniformLocation(program,k)]));
 return ridge=>{
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,ridge?.texture??null);
  gl.uniform1i(u.ridgeDepth,3);gl.uniform1i(u.ridgeEnabled,!!ridge);
  if(ridge){
   gl.uniformMatrix3fv(u.ridgeBasis,false,ridge.basis);
   gl.uniform3fv(u.ridgeOrigin,ridge.anchor);
  }
 };
}

export const ridgeReceiver=`
uniform highp sampler2D ridgeDepth;
uniform mat3 ridgeBasis;
uniform vec3 ridgeOrigin;
uniform bool ridgeEnabled;
float ridgeShade(vec3 p,vec3 n,vec3 light,float altitude){
 if(!ridgeEnabled)return 0.;
 vec3 q=transpose(ridgeBasis)*(p-ridgeOrigin)/vec3(14400.,14400.,48000.)+.5;
 float fade=1.-smoothstep(.36,.495,max(abs(q.x-.5),abs(q.y-.5)));
 if(fade<=0.)return 0.;
 float blocked=0.;
 float cosine=clamp(dot(n,light),.065,1.);
 // Bound depth variation across the diagonal of one light-map texel.
 float bias=(4.+21.*sqrt(1.-cosine*cosine)/cosine)/48000.;
 vec2 texel=q.xy*1024.-.5,f=fract(texel);
 for(int i=0;i<4;i++){
  vec2 corner=vec2(i&1,i>>1),weight=mix(1.-f,f,corner);
  float z=texelFetch(ridgeDepth,ivec2(floor(texel)+corner),0).r;
  blocked+=weight.x*weight.y*step(z+bias,q.z);
 }
 return blocked*fade*smoothstep(.0,.08,light.z)*(1.-smoothstep(3800.,6500.,altitude));
}`;

// Keep a fixed light-space depth map over the current site. Snap the
// receiver origin in light space to make camera turns shadow-invariant.
export function makeTerrainShadow(gl,program){
 const p=program(vertex,fragment),texture=gl.createTexture(),fbo=gl.createFramebuffer();
 const axes=gl.getUniformLocation(p,'lightAxes'),eye=gl.getUniformLocation(p,'origin');
 const weight=gl.getUniformLocation(p,'previousWeight');
 gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1024,1024);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
 let cached;
 return (rings,sun,camera,previousWeight)=>{
  if(!ready||sun[2]<=0||!rings.length)return null;
  const z=unit(sun.map(v=>-Math.round(v*1024)/1024));
  const x=unit(cross(Math.abs(z[1])<.95?[0,1,0]:[1,0,0],z)),y=cross(z,x);
  const basis=[...x,...y,...z];
  const anchor=ridgeAnchor([x,y,z],camera);
  const key=[...basis,...anchor,previousWeight].join(',');
  if(cached?.key===key&&cached.site===rings[0].vao)return cached;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,1024,1024);
  gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(p);
  gl.uniformMatrix3fv(axes,false,basis);gl.uniform3fv(eye,anchor);gl.uniform1f(weight,previousWeight);
  let triangles=0,draws=0;
  const reach=Math.hypot(...anchor)+27000;
  for(let i=0;i<rings.length&&4*2**i<reach;i++){
   const ring=rings[i];
   gl.bindVertexArray(ring.vao);
   gl.drawElements(gl.TRIANGLES,ring.count,ring.tree?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0);
   triangles+=ring.count/3;draws++;
  }
  gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  cached={texture,basis,anchor,key,site:rings[0].vao,triangles:0,draws:0};
  return {...cached,triangles,draws};
 };
}
