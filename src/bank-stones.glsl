// Jittered stone centers on a planet-fixed plane. The second closest
// center bounds each rounded rim and leaves a sand seam between stones.
vec4 gravel(vec2 meters,ivec2 block,float cell,float pixel){
 vec2 p=meters/cell,f=fract(p);
 ivec2 id=ivec2(floor(p))+block*int(8192./cell);
 float first=4.,second=4.,tint=0.;
 vec2 radial=vec2(0.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 offset=ivec2(x,y);
  ivec3 stone=ivec3(id+offset,int(1./cell));
  vec2 center=vec2(hash(stone,seed^179u),hash(stone,seed^233u));
  vec2 delta=f-vec2(offset)-mix(vec2(.04),vec2(.96),center);
  float d=dot(delta,delta);
  if(d<first){
   second=first;first=d;radial=delta;tint=hash(stone,seed^587u);
  }else second=min(second,d);
 }
 float radius=.15+.46*fract(tint*17.);
 vec2 axis=normalize(vec2(fract(79.*tint)-.5,fract(31.*tint)-.5)+.0001);
 radial+=axis*dot(axis,radial)*.57;
 float rim=min(radius-length(radial),.48*(sqrt(second)-sqrt(first)));
 float coverage=smoothstep(-pixel/cell,pixel/cell+.055,rim);
 return vec4(radial/radius,tint,coverage);
}
// Blend projections at diagonal slopes. The block index keeps the fine
// cells stable when a terrain replacement changes the camera origin.
vec4 bankStones(vec3 meters,vec3 radial,float cell,float pixel,out vec3 slope){
 vec3 weight=pow(abs(radial),vec3(12.));
 weight/=dot(weight,vec3(1.));
 vec4 material=vec4(0.);
 slope=vec3(0.);
 if(weight.x>.001){
  vec4 g=gravel(meters.yz,detailBlock.yz,cell,pixel);
  material+=weight.x*g;slope.yz+=weight.x*g.xy*g.w;
 }
 if(weight.y>.001){
  vec4 g=gravel(meters.xz,detailBlock.xz,cell,pixel);
  material+=weight.y*g;slope.xz+=weight.y*g.xy*g.w;
 }
 if(weight.z>.001){
  vec4 g=gravel(meters.xy,detailBlock.xy,cell,pixel);
  material+=weight.z*g;slope.xy+=weight.z*g.xy*g.w;
 }
 return material;
}
