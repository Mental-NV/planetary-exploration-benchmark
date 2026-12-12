import {dot} from './world.js';
import {shapes,visibleAt,scatterSurface,makePropMesh} from './surface-props.js';
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 material;
layout(location=3) in vec3 center;
layout(location=4) in vec3 instance;
uniform vec3 cameraLocal, rightLocal, upLocal, forwardLocal, sunLocal;
uniform vec2 projection;
uniform float time, maxRange;
uniform int organic;
out vec3 litColor;
out float distanceToEye;
void main(){
 float yaw=instance.y,len=instance.x,rnd=instance.z;
 mat2 rotate=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
 vec3 model=vec3(rotate*position.xy,position.z);
 if(organic!=0){
  float wind=sin(time*2.7+center.x*.009+center.y*.02)+.26*sin(time*5.7+center.y*.013);
  model.xy+=vec2(.042,.023)*model.z*model.z*wind;
 }
 vec3 p=center+model*len-cameraLocal;
 float z=dot(forwardLocal,p);
 distanceToEye=length(p);
 vec3 n=vec3(rotate*normal.xy,normal.z);
 float day=smoothstep(-.16,.14,sunLocal.z);
 float light=.06+day*(.39+.61*max(0.,dot(n,sunLocal)));
 litColor=material*material*light*(.74+.48*rnd);
 gl_Position=vec4(dot(rightLocal,p)*projection.x,dot(upLocal,p)*projection.y,
                 (2.*log2(max(.01,z)+1.)/25.-1.)*z,z);
 if(distanceToEye>maxRange)gl_Position=vec4(3.,3.,3.,1.);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 litColor;
in float distanceToEye;
out vec4 outColor;
uniform float maxRange;
void main(){
 vec3 c=mix(litColor,vec3(.18,.32,.49),1.-exp(-distanceToEye/25500.));
 float fade=1.-smoothstep(maxRange*.76,maxRange,distanceToEye);
 float threshold=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(fade<threshold)discard;
 outColor=vec4(pow(c/(1.+c),vec3(1./2.2)),1.);
}`;
export function makePropsRenderer(gl,makeProgram){
 const p=makeProgram(vs,fs),u=Object.fromEntries(['cameraLocal','rightLocal','upLocal','forwardLocal','sunLocal','projection','time','maxRange','organic'].map(k=>[k,gl.getUniformLocation(p,k)]));
 const items=shapes.map(k=>{
  const vao=gl.createVertexArray(),geometry=gl.createBuffer(),instances=gl.createBuffer(),mesh=makePropMesh(k);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,geometry);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,12*i);}
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  for(let i=3;i<5;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*(i-3));gl.vertexAttribDivisor(i,1);}
  gl.bindVertexArray(null);
  return {k,vao,instances,vertices:mesh.length/9,count:0};
 });
 let prepared=null, rendered={draws:0,triangles:0,instances:0};
 function setSite(frame,seed,meshHeight){
  if(prepared===frame)return;
  prepared=frame;
  const values=scatterSurface(frame,seed,meshHeight);
  for(const item of items){
   const data=values[item.k];item.count=data.length/6;
   gl.bindBuffer(gl.ARRAY_BUFFER,item.instances);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
 }
 function draw({frame,cameraLocal,right,up,forward,sun,lens,w,h,alt,seconds,enabled}){
  rendered={draws:0,triangles:0,instances:0};
  if(!enabled||prepared!==frame||!frame||alt>1400)return;
  const local=v=>[dot(v,frame.east),dot(v,frame.north),dot(v,frame.d)];
  gl.useProgram(p);gl.enable(gl.DEPTH_TEST);
  gl.uniform3fv(u.cameraLocal,cameraLocal);
  for(const [k,v] of Object.entries({rightLocal:right,upLocal:up,forwardLocal:forward,sunLocal:sun}))gl.uniform3fv(u[k],local(v));
  gl.uniform2f(u.projection,2*h/(w*lens),2/lens);gl.uniform1f(u.time,seconds);
  for(const item of items){
   const range=visibleAt[item.k];
   if(!item.count||alt>range)continue;
   gl.bindVertexArray(item.vao);
   gl.uniform1i(u.organic,item.k==='stone'?0:1);gl.uniform1f(u.maxRange,range);
   gl.drawArraysInstanced(gl.TRIANGLES,0,item.vertices,item.count);
   rendered.draws++;rendered.triangles+=item.vertices*item.count/3;rendered.instances+=item.count;
  }
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
 }
 return {setSite,draw,counts:()=>rendered};
}
