import {cross,unit} from './world.js';

export const SHADOW_SIZE=512,SHADOW_SPAN=160,CONTACT_SPAN=8;
export function shadowAxes(sun,span){
 // The contact tile resolves 3 cm. Even small angular steps move a
 // tree shadow several texels at once. Cache coarser 62.5 cm shadows
 // across small changes in the sun, with their own sampling basis.
 const n=unit(sun.map(v=>span===CONTACT_SPAN?-v:-Math.round(v*512)/512));
 const r=unit(cross([0,1,0],n));
 return [r,cross(n,r),n];
}
// Snap each footprint independently so a step need only refresh the close tile.
export function shadowTile(basis,eye,span){
 const snap=(axis,step)=>Math.round((eye[0]*axis[0]+eye[1]*axis[1]+eye[2]*axis[2])/step)*step;
 const step=2*span/SHADOW_SIZE*32;
 const x=snap(basis[0],step),y=snap(basis[1],step);
 const z=snap(basis[2],2*SHADOW_SPAN/SHADOW_SIZE*32);
 return basis[0].map((v,i)=>x*v+y*basis[1][i]+z*basis[2][i]);
}
export function intersectsTile(group,basis,origin,span){
 const [x,y,z]=group.center;
 return basis.every((v,i)=>Math.abs((x-origin[0])*v[0]+(y-origin[1])*v[1]+(z-origin[2])*v[2])
  <=(i===2?SHADOW_SPAN:span)+group.radius);
}
// A 256 m forest batch can straddle the entire 16 m contact tile.
// Retain the packed root offsets and the original draw order. Only
// rebuild this list when the light tile or the instance set changes.
export function contactCasters(items,basis,origin,qualityCount){
 const packed=[],ranges=new Map();
 for(const item of items){
  const start=packed.length/7,count=qualityCount(item),a=item.packed;
  for(const group of item.groups){
   if(group.offset>=count)break;
   if(!intersectsTile(group,basis,origin,CONTACT_SPAN))continue;
   for(let j=group.offset;j<group.offset+group.count;j++){
    const i=7*j;
    const bounds={center:[a[i],a[i+1],a[i+2]],radius:1.52*a[i+3]+Math.abs(a[i+6])+.03};
    if(intersectsTile(bounds,basis,origin,CONTACT_SPAN))
     for(let k=0;k<7;k++)packed.push(a[i+k]);
   }
  }
  if(packed.length>start*7)ranges.set(item,[{offset:start,count:packed.length/7-start}]);
 }
 return {ranges,data:new Float32Array(packed)};
}
export function shadowUniforms(gl,program){
 const u=Object.fromEntries(['shadowDepth','shadowBasis','shadowOrigin','shadowSpan','contactOrigin','contactBasis']
  .map(k=>[k,gl.getUniformLocation(program,k)]));
 return shadow=>{
  gl.uniform1f(u.shadowSpan,shadow?SHADOW_SPAN:0);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadow?.depth??null);gl.uniform1i(u.shadowDepth,2);
  if(shadow){
   gl.uniformMatrix3fv(u.shadowBasis,false,shadow.basis);
   gl.uniform3fv(u.shadowOrigin,shadow.origin);
   if(shadow.contact)gl.uniformMatrix3fv(u.contactBasis,false,shadow.contact.basis);
   gl.uniform4f(u.contactOrigin,...(shadow.contact?.origin??shadow.origin),shadow.contact?CONTACT_SPAN:0);
  }
 };
}
export const propShadow=`
uniform highp sampler2DShadow shadowDepth;
uniform vec3 cameraLocal;
uniform mat3 shadowBasis,contactBasis;
uniform vec3 shadowOrigin;
uniform vec4 contactOrigin;
uniform float shadowSpan;
float shadowTile(vec3 p,float tile,float bias){
 // Average four bilinearly filtered depth comparisons for thin
 // casters. Both tiles fade before the kernel reaches the seam.
 vec3 uvz=vec3((p.x+tile)*.5,p.y,p.z-bias);
 if(tile==0.)return texture(shadowDepth,uvz);
 vec2 d=vec2(.25,.5)/${SHADOW_SIZE}.;
 return .25*(texture(shadowDepth,uvz+vec3(d,0.))+
             texture(shadowDepth,uvz-vec3(d,0.))+
             texture(shadowDepth,uvz+vec3(d.x,-d.y,0.))+
             texture(shadowDepth,uvz+vec3(-d.x,d.y,0.)));
}
float foliageShadow(vec3 p,float bias){
 if(shadowSpan<=0.)return 0.;
 vec3 q=transpose(shadowBasis)*(p-shadowOrigin)/(2.*shadowSpan)+.5;
 float range=length(p-cameraLocal);
 float rim=1.-smoothstep(.7*shadowSpan,.92*shadowSpan,range);
 if(rim<=0.||q.z<0.||q.z>1.)return 0.;
 float fine=0.,weight=0.;
 if(contactOrigin.w>0.){
  weight=1.-smoothstep(.55*contactOrigin.w,.90*contactOrigin.w,range);
  if(weight>0.){
   vec3 uvz=transpose(contactBasis)*(p-contactOrigin.xyz)/vec3(2.*contactOrigin.ww,2.*shadowSpan)+.5;
   fine=shadowTile(uvz,1.,bias*contactOrigin.w/shadowSpan);
  }
 }
 if(weight>=1.)return fine;
 return mix(shadowTile(q,0.,bias),fine,weight)*rim;
}
`;
