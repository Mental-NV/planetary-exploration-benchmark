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
float cloudDensity(vec3 p,float cover,bool budget,float stride){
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
 // A grazing ray may travel several kilometres between samples. Smooth
 // each octave toward its mean when the ray stride or a pair of display
 // pixels is wider than a lobe. Both widths are in planet radii.
 float span=max(stride,2.*cloudFootprint/6371000.);
 float baseGain=1.-smoothstep(.00028,.0011,span);
 float lobeGain=1.-smoothstep(.00012,.00049,span);
 float fineGain=1.-smoothstep(.000025,.00018,span);
 float base=baseGain>0.?mix(.5,noise(p*1350.,seed^519u),baseGain):.5;
 float lobe=lobeGain>0.?mix(.5,noise(p*4200.,seed^770u),lobeGain):.5;
 // Correlate column depth with the rising lobes. Retain the same large
 // shapes in sun rays, reflections and shadows as in the view march.
 float cell=mix(.63*base+.37*lobe,.5,footprint);
 float tower=smoothstep(.35-.15*weather,.72-.12*weather,core+.43*(cell-.5));
 float baseHeight=1620.+(1.-tower)*630.+240.*(1.-cell);
 float topHeight=2680.+tower*3870.+610.*cell;
 float shape=smoothstep(baseHeight,baseHeight+560.,altitude)*(1.-smoothstep(topHeight-920.,topHeight,altitude));
 if(shape<=0.)return 0.;
 float edge=cover*.48+core*.44+cell*.08-footprint*.044;
 if(footprint<1.){
  float detail=(budget||fineGain<=0.)?.5:mix(.5,noise(p*16300.,seed^341u),fineGain);
  edge+=(1.-footprint)*(.42*(cell-.5)+.19*(lobe-.5)+.19*(detail-.5));
 }
 // Full coverage does not imply uniform optical depth inside the core.
 return shape*smoothstep(.50-.17*weather,.64-.17*weather,edge)*weather*2.7*(.43+1.14*cell);
}
// Advection is tangential. Translating radii as well as directions
// would drive the entire cloud deck underground after a long flight.
vec3 windPoint(vec3 p){
 vec3 drift=vec3(.21,0.,-.29)*seconds*.000004*windScale;
 return normalize(p+drift)*length(p);
}
// Project a receiver or reflected ray through the same moving density
// field. Two representative shells approximate integrated extinction.
#include <cloud-layers>
float cloudOcclusion(vec3 p,vec3 ray){
 if(weather<=0.||dot(p,ray)<=0.)return 0.;
 float trans=1.;
 vec2 exits=cloudExit(p,ray),weight=layerWeight(exits);
 for(int i=0;i<2;i++){
  float t=exits[i];
  if(t<=0.)continue;
  vec3 q=windPoint(p+ray*t);
  float density=cloudDensity(q,cloudCover(q),true,.00015);
  trans*=mix(1.,exp(-density*.86),weight[i]);
 }
 return 1.-trans;
}
// x/y: visible outer interval; z/w: transparent gap inside it.
vec4 cloudIntervals(vec3 camera,vec3 ray,float surface){
 const float inner=cloudInner,outer=1.0011301;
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
 if(weather<=0.) return vec4(0.);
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
 // Neighboring rays cover the whole interval. Restricting the offset
 // to its center leaves gaps that line up into layers at grazing angles.
 // Offset neighbours by close to four and three ninths of a step so
 // the 3x3 filter covers the interval. Vary phase smoothly over six
 // pixels to break up repeating stripes without hard tile boundaries.
 vec2 pixel=floor(gl_FragCoord.xy);
 float phase=noise(vec3(pixel/6.,0.),971u);
 float jitter=fract(dot(pixel,vec2(.442,.318))+phase)-.5;
 float trans=1.;
 vec3 lit=vec3(0.);
 // During the tour fade, let optical depth go to zero continuously.
 // A fixed density cutoff can drop a long grazing interval all at once.
 float threshold=.005*min(1.,10.*weather);
 float scatter=.38+.62*pow(max(0.,dot(ray,sun)),6.);
 for(int i=0;i<20;i++){
  if(float(i)>=steps)break;
  float a=float(i)/steps,b=min((float(i)+1.)/steps,1.),lo=a*lengthInCloud,hi=b*lengthInCloud;
  if(local>.001){
   lo=mix(lo,shortRange*(exp(a*growth)-1.),local);
   hi=mix(hi,shortRange*(exp(b*growth)-1.),local);
  }
  float ds=hi-lo,distance=(hi+lo)*.5+jitter*ds;
  bool farSide=gap>0.&&distance>=nearLength;
  float fromEye=start+distance+(farSide?gap:0.);
  vec3 p=camera+ray*fromEye;
  vec3 samplePoint=windPoint(p);
  float cover=budget?(farSide?backMacro:macro):cloudCover(samplePoint);
  float den=cloudDensity(samplePoint,cover,budget,ds);
  if(den>threshold){
   float cn=den*.52;
   if(!budget){
    float close=cloudDensity(windPoint(p+sun*.00011),cover,true,ds);
    float high=cloudDensity(windPoint(p+sun*.00039),cover,true,max(.0002,ds));
    cn=.58*close+.92*high;
   }
   float illum=smoothstep(-.16,.16,dot(normalize(p),sun));
   float shadow=exp(-cn*1.14);
   float opacity=1.-exp(-den*ds*2050.);
   // Grazing views traverse many kilometres of air before reaching a
   // cloud. Attenuate the contrast of distant lobes in that path.
   float haze=smoothstep(.0019,.017,fromEye)*(1.-smoothstep(18000.,65000.,h));
   float light=mix(.16+(.59+scatter)*shadow,.53+.31*scatter,haze);
   // In planetary shadow only diffuse skylight remains. Exposed tops
   // receive more of it than dense cores or the underside of the deck.
   float top=smoothstep(2200.,6100.,(length(p)-1.)*6371000.);
   float ambient=(1.+.67*top)/(1.+.25*den);
   vec3 tint=mix(vec3(.0035,.0052,.0094)*ambient,vec3(.91,.97,1.04)*light,illum);
   lit+=trans*opacity*tint;
   trans*=1.-opacity;
  }
  if(trans<.02)break;
 }
 return vec4(lit,1.-trans);
}
