import {dot} from './world.js';
import {makeRing,ringIndex} from './landing.js';
 // Interpolate the same two triangles sent to the mesh, not a more
 // detailed analytic height that could put the camera below a coarse tile.
export function meshHeight(rings,x,y){
 const max=Math.max(Math.abs(x),Math.abs(y));
 const primary=Math.max(0,Math.ceil(Math.log2(max/8)));
 for(const l of [primary,primary-1,primary+1]){
  const ring=rings[l];if(!ring)continue;
  const data=ring.data,step=2**l;
  const i0=Math.floor(x/step),j0=Math.floor(y/step);
  for(let j=Math.max(-8,j0-1);j<=Math.min(7,j0+1);j++){
   for(let i=Math.max(-8,i0-1);i<=Math.min(7,i0+1);i++){
    if(l>0&&i>=-4&&i<4&&j>=-4&&j<4)continue;
    const a=6*ringIndex(i,j,l,rings.length),b=6*ringIndex(i+1,j,l,rings.length);
    const c=6*ringIndex(i,j+1,l,rings.length),d=6*ringIndex(i+1,j+1,l,rings.length);
    for(const [a0,b0,c0] of [[a,b,c],[b,d,c]]){
     const x0=data[a0],y0=data[a0+1],dx=x-x0,dy=y-y0;
     const bx=data[b0]-x0,by=data[b0+1]-y0,cx=data[c0]-x0,cy=data[c0+1]-y0;
     const det=bx*cy-cx*by;
     if(!det)continue;
     const u=(dx*cy-dy*cx)/det,v=(dy*bx-dx*by)/det;
     if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001){
      const h=data[a0+2];return h+(data[b0+2]-h)*u+(data[c0+2]-h)*v;
     }
    }
   }
  }
 }
 return 0;
}
const vert=`#version 300 es
layout(location=0) in vec3 local;
layout(location=1) in vec2 tileCoords;
layout(location=2) in float terrainHeight;
uniform vec3 cameraLocal, rightLocal, upLocal, forwardLocal;
uniform vec2 projection;
out vec3 localPos,cameraRelative;
out vec2 coords;
out float reliefM;
void main(){
 localPos=local;coords=tileCoords;reliefM=terrainHeight;cameraRelative=local-cameraLocal;
 float z=dot(forwardLocal,cameraRelative);
 float k=log2(max(.01,z)+1.)/25.;
 gl_Position=vec4(dot(rightLocal,cameraRelative)*projection.x,dot(upLocal,cameraRelative)*projection.y,(2.*k-1.)*z,z);
}
`;
export function makeGroundRenderer(gl,makeProgram,frag){
 const program=makeProgram(vert,frag);
 const u=Object.fromEntries(['cameraLocal','rightLocal','upLocal','forwardLocal','projection','sunLocal','height','opacity','seed','seconds','weather','cloudSteps','sun','worldCamera','tangentToWorld'].map(x=>[x,gl.getUniformLocation(program,x)]));
 let rings=[],frame,seed;
 const levels=21;
 function prepare(target,s){
  if(frame===target&&seed===s)return;
  for(const r of rings){gl.deleteVertexArray(r.vao);gl.deleteBuffer(r.vbo);gl.deleteBuffer(r.ibo);}
  frame=target;seed=s;rings=[];
  for(let l=0;l<levels;l++){
   const {data,indices}=makeRing(frame,seed,l,levels);
   const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
   gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
   gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,12);
   gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,24,20);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   rings.push({vao,vbo,ibo,count:indices.length,data});
  }
  gl.bindVertexArray(null);
 }
 function draw({right,up,forward,lens,w,h,alt,opacity,cameraLocal,seconds,sun,worldCamera,weather,cloudSteps}){
  if(!frame||opacity<=0)return;
  const local=v=>[dot(v,frame.east),dot(v,frame.north),dot(v,frame.d)];
  gl.useProgram(program);
  gl.uniform3fv(u.cameraLocal,cameraLocal);
  for(const [key,val] of Object.entries({rightLocal:right,upLocal:up,forwardLocal:forward,sunLocal:sun}))gl.uniform3fv(u[key],local(val));
  gl.uniformMatrix3fv(u.tangentToWorld,false,[...frame.east,...frame.north,...frame.d]);
  gl.uniform3fv(u.worldCamera,worldCamera);gl.uniform3fv(u.sun,sun);
  gl.uniform1f(u.weather,weather);gl.uniform1i(u.cloudSteps,cloudSteps);
  gl.uniform2f(u.projection,2*h/(w*lens),2/lens);
  gl.uniform1f(u.height,alt);gl.uniform1f(u.seconds,seconds);gl.uniform1f(u.opacity,opacity);gl.uniform1ui(u.seed,seed);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
  if(opacity<1){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);}
  // Outer rings first; intervals are contiguous and share stitched edges.
  for(let l=rings.length-1;l>=0;l--){
   const {vao,count}=rings[l];gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  }
  gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 }
 return {prepare,draw,heightAt:(x,y)=>meshHeight(rings,x,y),counts:()=>({rings:rings.length,triangles:rings.reduce((n,r)=>n+r.count/3,0)})};
}
