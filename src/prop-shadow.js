// The two atlas tiles share a light orientation and depth interval. Snap
// each footprint independently so a step need only refresh the close tile.
export const SHADOW_SIZE=512,SHADOW_SPAN=160,CONTACT_SPAN=8;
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
 const u=Object.fromEntries(['shadowDepth','shadowBasis','shadowOrigin','shadowSpan','contactOrigin']
  .map(k=>[k,gl.getUniformLocation(program,k)]));
 return shadow=>{
  gl.uniform1f(u.shadowSpan,shadow?SHADOW_SPAN:0);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadow?.depth??null);gl.uniform1i(u.shadowDepth,2);
  if(shadow){
   gl.uniformMatrix3fv(u.shadowBasis,false,shadow.basis);
   gl.uniform3fv(u.shadowOrigin,shadow.origin);
   gl.uniform4f(u.contactOrigin,...(shadow.contact??shadow.origin),shadow.contact?CONTACT_SPAN:0);
  }
 };
}
export const propShadow=`
uniform highp sampler2D shadowDepth;
uniform vec3 cameraLocal;
uniform mat3 shadowBasis;
uniform vec3 shadowOrigin;
uniform vec4 contactOrigin;
uniform float shadowSpan;
float shadowTile(vec3 p,float tile,float bias){
 // Filter comparison results. Half-texel coordinates stay inside the
 // current tile because the caller fades everything before its rim.
 const float size=${SHADOW_SIZE}.;
 vec2 texel=(p.xy+vec2(tile,0.))*size-.5,f=fract(texel);
 float blocked=0.;
 for(int i=0;i<4;i++){
  vec2 corner=vec2(i&1,i>>1),weight=mix(1.-f,f,corner);
  vec2 uv=(floor(texel)+corner+.5)/vec2(2.*size,size);
  blocked+=weight.x*weight.y*step(texture(shadowDepth,uv).r+bias,p.z);
 }
 return blocked;
}
float foliageShadow(vec3 p,float bias){
 if(shadowSpan<=0.)return 0.;
 vec3 q=transpose(shadowBasis)*(p-shadowOrigin)/(2.*shadowSpan)+.5;
 float range=length(p-cameraLocal);
 float rim=1.-smoothstep(.7*shadowSpan,.92*shadowSpan,range);
 if(rim<=0.||q.z<0.||q.z>1.)return 0.;
 float fine=0.,weight=0.;
 if(contactOrigin.w>0.){
  vec2 uv=(transpose(shadowBasis)*(p-contactOrigin.xyz)).xy/(2.*contactOrigin.w);
  weight=1.-smoothstep(.55*contactOrigin.w,.90*contactOrigin.w,range);
  if(weight>0.)fine=shadowTile(vec3(uv+.5,q.z),1.,bias*contactOrigin.w/shadowSpan);
 }
 if(weight>=1.)return fine;
 return mix(shadowTile(q,0.,bias),fine,weight)*rim;
}
`;
