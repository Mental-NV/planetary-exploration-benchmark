vec2 hit(vec3 o,vec3 d,float r){
 float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;
 if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);
}
// At orbital scale a pixel covers many kilometres. Reduce subpixel
// noise before estimating opacity to avoid a speckled opaque disc.
uniform float cloudFootprint;
float cloudCover(vec3 p){
 return fbm(normalize(p),13.,3,seed^97u)+.09*(noise(p*180.,seed^18u)-.5);
}
float cloudDensity(vec3 p,float cover,bool budget){
 float altitude=(length(p)-1.)*6371000.;
 vec3 normal=p/length(p);
 // Cloud columns keep a coherent footprint from below to above. Their
 // tops depend on the local cell core rather than one planet-wide ceiling.
 float core=.67*noise(normal*370.,seed^675u)+.33*noise(normal*1050.,seed^518u);
 float footprint=smoothstep(800.,13000.,cloudFootprint);
 if(footprint>0.){
  float band=noise(normal*38.,seed^675u);
  core=mix(core,.5+.5*(band-.5)+.4*(cover-.5),footprint);
 }
 float tower=smoothstep(.35-.15*weather,.72-.12*weather,core);
 float baseHeight=1750.+(1.-tower)*560.;
 float topHeight=2850.+tower*4200.;
 float shape=smoothstep(baseHeight,baseHeight+720.,altitude)*(1.-smoothstep(topHeight-850.,topHeight,altitude));
 float base=noise(p*1350.,seed^519u);
 float lobes=budget?base:base*.67+noise(p*3800.,seed^770u)*.33;
 float edge=cover*.48+core*.44+mix(lobes,.5,footprint)*.08;
 edge-=footprint*.044;
 return shape*smoothstep(.50-.17*weather,.64-.17*weather,edge)*weather*2.7;
}
// Advection is tangential. Translating radii as well as directions
// would drive the entire cloud deck underground after a long flight.
vec3 windPoint(vec3 p){
 vec3 drift=vec3(.21,0.,-.29)*seconds*.000004*windScale;
 return normalize(p+drift)*length(p);
}
// Project a receiver or reflected ray through the same moving density
// field. Two representative shells approximate integrated extinction.
float cloudOcclusion(vec3 p,vec3 ray){
 if(weather<=.015||dot(p,ray)<=0.)return 0.;
 float optical=0.;
 for(int i=0;i<2;i++){
  float radius=1.+(i==0?2750.:4700.)/6371000.;
  float t=hit(p,ray,radius).y;
  if(t<=0.)continue;
  vec3 q=windPoint(p+ray*t);
  optical+=cloudDensity(q,cloudCover(q),true);
 }
 return 1.-exp(-optical*.86);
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
 // In heavy weather, High spends extra samples on long occupied rays
 // without increasing the cloud buffer resolution. Short rays keep 12.
 if(cloudSteps==12)steps+=8.*smoothstep(.55,.90,weather)*smoothstep(.003,.014,lengthInCloud);
 float h=(length(camera)-1.)*6371000.;
 float local=smoothstep(1500.,2400.,h)*(1.-smoothstep(5300.,7200.,h))*(1.-smoothstep(.0001,.004,start));
 const float shortRange=.00037;
 float growth=local>.001?log(1.+lengthInCloud/shortRange):0.;
 float nearLength=limits.z-start;
 // At low presets use a cover estimate for each occupied segment, rather
 // than one at the midpoint of the transparent cavity.
 float macro=0.,backMacro=0.;
 if(budget){
  if(gap>0.){
   macro=cloudCover(windPoint(camera+ray*((start+limits.z)*.5)));
   backMacro=cloudCover(windPoint(camera+ray*((limits.w+end)*.5)));
  } else macro=cloudCover(windPoint(camera+ray*((start+end)*.5)));
  if(max(macro,backMacro)<.19)return vec4(0.);
 }
 float stormLight=budget?0.:smoothstep(.50,.92,weather);
 // Stable interleaved offsets soften grazing-ray sampling bands.
 float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 float trans=1.;
 vec3 lit=vec3(0.);
 float scatter=.38+.62*pow(max(0.,dot(ray,sun)),6.);
 for(int i=0;i<20;i++){
  if(float(i)>=steps)break;
  float a=float(i)/steps,b=min((float(i)+1.)/steps,1.),lo=a*lengthInCloud,hi=b*lengthInCloud;
  if(local>.001){
   lo=mix(lo,shortRange*(exp(a*growth)-1.),local);
   hi=mix(hi,shortRange*(exp(b*growth)-1.),local);
  }
  float ds=hi-lo,distance=(hi+lo)*.5+jitter*ds*.66;
  bool farSide=gap>0.&&distance>=nearLength;
  float fromEye=start+distance+(farSide?gap:0.);
  vec3 p=camera+ray*fromEye;
  vec3 samplePoint=windPoint(p);
  float cover=budget?(farSide?backMacro:macro):cloudCover(samplePoint);
  float den=cloudDensity(samplePoint,cover,budget);
  if(den>.005){
   float cn=budget?den*.52:cloudDensity(windPoint(p+sun*.00024),cover,budget);
   float illum=smoothstep(-.16,.16,dot(normalize(p),sun));
   float shadow=exp(-cn*.58);
   float opacity=1.-exp(-den*ds*1350.);
   float light=.54+scatter*shadow*.68;
   float detailLight=stormLight*(1.-smoothstep(.00038,.00155,fromEye));
   if(detailLight>0.){
    // Approximate patchy sunward occlusion using one wind-advected light
    // field. Evaluate it in the cloud, not at camera coordinates.
    vec3 lamp=samplePoint+sun*.00052;
    float skyGap=smoothstep(.24,.76,noise(lamp*9200.,seed^904u));
    float hSample=(length(p)-1.)*6371000.;
    float interior=smoothstep(2200.,3200.,hSample)*(1.-smoothstep(5100.,6900.,hSample));
    light*=mix(1.,.44+.81*skyGap,.86*detailLight*interior);
   }
   vec3 tint=mix(vec3(.021,.036,.066),vec3(.91,.97,1.04)*light,illum);
   lit+=trans*opacity*tint;
   trans*=1.-opacity;
  }
  if(trans<.02)break;
 }
 return vec4(lit,1.-trans);
}
