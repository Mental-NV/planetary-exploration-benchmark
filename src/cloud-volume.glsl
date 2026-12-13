vec2 hit(vec3 o,vec3 d,float r){
 float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;
 if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);
}
float cloudCover(vec3 p){
 return fbm(normalize(p),13.,3,seed^97u)+.09*(noise(p*180.,seed^18u)-.5);
}
float cloudDensity(vec3 p,float cover,bool budget){
 float altitude=(length(p)-1.)*6371000.;
 float shape=smoothstep(1500.,2400.,altitude)*(1.-smoothstep(5300.,7200.,altitude));
 float base=noise(p*1350.,seed^519u);
 float lobes=budget?base:base*.67+noise(p*3800.,seed^770u)*.33;
 return shape*smoothstep(.43-.26*weather,.62-.26*weather,cover*.8+lobes*.2)*weather*2.7;
}
// x/y: visible outer interval; z/w: transparent gap inside it.
vec4 cloudIntervals(vec3 camera,vec3 ray,float surface){
 const float inner=1.0002354,outer=1.0011301;
 vec2 a=hit(camera,ray,outer),b=hit(camera,ray,inner);
 if(a.y<=0.)return vec4(0.);
 float start=max(a.x,0.),end=a.y;
 if(length(camera)<inner)start=max(start,b.y);
 else if(b.x>start&&surface>0.&&surface<=b.y)end=min(end,b.x);
 if(surface>0.)end=min(end,surface);
 if(end<=start)return vec4(0.);
 return vec4(start,end,clamp(b.x,start,end),clamp(b.y,start,end));
}
vec4 cloudLayer(vec3 camera,vec3 ray,float surface){
 if(weather<.015) return vec4(0.);
 vec4 limits=cloudIntervals(camera,ray,surface);
 float start=limits.x,end=limits.y,gap=limits.w-limits.z;
 float lengthInCloud=end-start-gap;
 if(lengthInCloud<=0.)return vec4(0.);
 bool budget=cloudSteps<=9;
 float steps=float(max(1,cloudSteps));
 float ds=lengthInCloud/steps;
 float nearLength=limits.z-start;
 vec3 wind=vec3(.21,0.,-.29)*seconds*.000004*windScale;
 // At low presets use a cover estimate for each occupied segment, rather
 // than one at the midpoint of the transparent cavity.
 float macro=0.,backMacro=0.;
 if(budget){
  if(gap>0.){
   macro=cloudCover(camera+ray*((start+limits.z)*.5)+wind);
   backMacro=cloudCover(camera+ray*((limits.w+end)*.5)+wind);
  } else macro=cloudCover(camera+ray*((start+end)*.5)+wind);
  if(max(macro,backMacro)<.19)return vec4(0.);
 }
 float trans=1.;
 vec3 lit=vec3(0.);
 float scatter=.38+.62*pow(max(0.,dot(ray,sun)),6.);
 for(int i=0;i<20;i++){
  if(i>=cloudSteps)break;
  float distance=(float(i)+.5)*ds;
  bool farSide=gap>0.&&distance>=nearLength;
  vec3 p=camera+ray*(start+distance+(farSide?gap:0.));
  float cover=budget?(farSide?backMacro:macro):cloudCover(p+wind);
  float den=cloudDensity(p+wind,cover,budget);
  if(den>.005){
   float cn=budget?den*.52:cloudDensity(p+sun*.00024+wind,cover,budget);
   float illum=smoothstep(-.16,.16,dot(normalize(p),sun));
   float shadow=exp(-cn*.58);
   float opacity=1.-exp(-den*ds*1350.);
   vec3 tint=mix(vec3(.021,.036,.066),vec3(.91,.97,1.04)*(.54+scatter*shadow*.68),illum);
   lit+=trans*opacity*tint;
   trans*=1.-opacity;
  }
  if(trans<.02)break;
 }
 return vec4(lit,1.-trans);
}
