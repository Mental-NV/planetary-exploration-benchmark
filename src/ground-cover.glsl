// Slabs split along flat faces with a diagonal break at one or both ends.
// The jitter and radius leave room for the filtered rim within one cell.
// Return coverage, pigmentation, facet height and contact shade.
vec4 shards(vec2 meters,ivec2 anchor,float pixel,int frequency){
 vec2 p=meters*float(frequency)-.5,f=fract(p);
 ivec2 id=ivec2(floor(p))+anchor*frequency;
 float aa=clamp(pixel*float(frequency),.002,.08);
 vec4 layer=vec4(0.);
 for(int i=0;i<4;i++){
  ivec2 o=ivec2(i&1,i>>1);
  ivec3 cell=ivec3(id+o,frequency);
  vec2 jitter=vec2(hash(cell,seed^472u),hash(cell,seed^962u))-.5;
  vec2 d=f-vec2(o)-.60*jitter;
  float v=hash(cell,seed^965u),radius=.22+.34*v;
  if(dot(d,d)>(radius+.12)*(radius+.12))continue;
  float tint=hash(cell,seed^967u),angle=6.283185*fract(17.*v);
  vec2 axis=vec2(cos(angle),sin(angle));
  float s=dot(d,axis),t=dot(d,vec2(-axis.y,axis.x));
  float width=radius*(.29+.48*fract(19.*tint));
  float rim=min(width-abs(t),radius-length(d));
  rim=min(rim,.9*radius-abs(.84*s+.64*t+.15*radius*(v-.5)));
  float cover=smoothstep(-aa,aa,rim);
  float facet=min(.18*radius+.09*s-.16*t,.55*max(0.,rim));
  layer.xy=mix(layer.xy,vec2(1.,tint),cover);
  layer.z=max(layer.z,facet/float(frequency));
  layer.w=max(layer.w,1.-smoothstep(.0,.04+aa,-rim));
 }
 return layer;
}
vec4 screeLayer(vec3 p,vec3 radial,float pixel,int frequency){
 vec3 w=pow(abs(radial),vec3(12.));
 w/=dot(w,vec3(1.));
 vec4 layer=vec4(0.);
 if(w.x>.001)layer+=w.x*shards(p.yz,soilAnchor.yz,pixel,frequency);
 if(w.y>.001)layer+=w.y*shards(p.xz,soilAnchor.xz,pixel,frequency);
 if(w.z>.001)layer+=w.z*shards(p.xy,soilAnchor.xy,pixel,frequency);
 return layer;
}
// Each 12.5 cm cell can shed a curled leaf or a blade of thatch. Only the four
// surrounding centers can overlap this fragment, including their rims.
// Return coverage, pigmentation, curl height and contact shade.
vec4 litter(vec2 meters,ivec2 block,float pixel,float density,float meadow){
 vec2 p=meters*8.-.5,f=fract(p);
 ivec2 id=ivec2(floor(p))+block*65536;
 vec4 leaf=vec4(0.);
 for(int i=0;i<4;i++){
  ivec2 o=ivec2(i&1,i>>1);
  ivec3 cell=ivec3(id+o,223);
  float v=hash(cell,seed^1791u);
  float present=smoothstep(v-.08,v+.08,density);
  if(present<=0.)continue;
  vec2 jitter=vec2(hash(cell,seed^761u),hash(cell,seed^1298u))-.5;
  vec2 d=f-vec2(o)-.70*jitter;
  float radius=.17+.36*fract(v*23.);
  if(dot(d,d)>(radius+.11)*(radius+.11))continue;
  float tint=hash(cell,seed^399u),angle=tint*6.283185;
  vec2 axis=vec2(cos(angle),sin(angle));
  float s=dot(d,axis)/radius,t=dot(d,vec2(-axis.y,axis.x))/radius;
  t+=.24*(fract(v*89.)-.5)*s*s;
  float aa=clamp(pixel*8./radius,.012,.22);
  float width=mix(.15+.37*fract(tint*43.),.052+.072*fract(tint*43.),meadow)*max(0.,1.-s*s);
  float rim=min(width-abs(t),1.-abs(s));
  float mask=present*smoothstep(-aa,aa,rim);
  float vein=1.-smoothstep(.015,.035+aa,abs(t));
  float curl=.0045*abs(t)+.001*s*s+.0008*vein;
  float shade=present*smoothstep(-aa-.11,-aa,rim);
  leaf.xyz=mix(leaf.xyz,vec3(1.,.1+.76*fract(tint*113.)+.14*vein,.002+curl),mask);
  leaf.w=max(leaf.w,shade);
 }
 return leaf;
}
vec4 leafLayer(vec3 meters,vec3 radial,float pixel,float density,float meadow){
 vec3 w=pow(abs(radial),vec3(12.));
 w/=dot(w,vec3(1.));
 vec4 layer=vec4(0.);
 if(w.x>.001)layer+=w.x*litter(meters.yz,detailBlock.yz,pixel,density,meadow);
 if(w.y>.001)layer+=w.y*litter(meters.xz,detailBlock.xz,pixel,density,meadow);
 if(w.z>.001)layer+=w.z*litter(meters.xy,detailBlock.xy,pixel,density,meadow);
 return layer;
}
// Tapered fissures in the plane facing the glacier. Each cell has
// a distinct length, cant and bend. Antialias both edges independently.
float fracture(vec2 meters,ivec2 block,float pixel,float cell,float warp,uint salt){
 float gain=1.-smoothstep(.013,.072,pixel/cell);
 if(gain<=0.)return 0.;
 vec2 p=meters*vec2(.5,1.)/cell-.5,f=fract(p);
 ivec2 id=ivec2(floor(p))+block*ivec2(128./cell,256./cell);
 float shade=0.,aa=.002+.7*pixel/cell;
 for(int i=0;i<4;i++){
  ivec2 offset=ivec2(i&1,i>>1);
  ivec3 k=ivec3(id+offset,318);
  float v=hash(k,seed^salt),w=hash(k,seed^(salt+379u));
  vec2 q=f-vec2(offset)-.64*(vec2(v,w)-.5);
  float t=q.x/(.18+.44*fract(17.*v));
  float tip=1.-abs(t);
  if(tip<=0.)continue;
  float line=q.y+t*.59*(fract(13.*w)-.5)+.095*abs(t+v-.5)+warp;
  float width=(.005+.041*fract(37.*w))*tip;
  float crack=1.-smoothstep(width-aa,width+aa,abs(line));
  shade=max(shade,crack*min(1.,width/aa));
 }
 return gain*shade;
}
