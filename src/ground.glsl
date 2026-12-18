#version 300 es
precision highp float;
precision highp int;
in vec3 localPos,cameraRelative,smoothNormal;
in vec2 coords;
in float reliefM,waterline;
out vec4 outColor;
uniform vec3 sunLocal;
uniform float height,opacity,seconds,exposure,waveScale,terrainDetail;
uniform vec3 detailOffset;
uniform ivec3 detailBlock;
uniform uint seed;
uniform bool depthOnly;
uniform int cloudSteps;
uniform float weather;
uniform vec3 sun, worldCamera;
uniform mat3 tangentToWorld, shadowBasis, waveVectors;
uniform vec3 wavePhase;
uniform sampler2D shadowDepth;
uniform vec3 shadowOrigin;
uniform float shadowSpan;
float foliageShadow(vec3 p){
 if(shadowSpan<=0.)return 0.;
 vec3 q=transpose(shadowBasis)*(p-shadowOrigin)/(2.*shadowSpan)+.5;
 float rim=1.-smoothstep(.41,.49,max(abs(q.x-.5),abs(q.y-.5)));
 if(rim<=0.||q.z<0.||q.z>1.)return 0.;
 float blocked=0.;
 for(int i=0;i<4;i++){
  vec2 off=vec2((i&1)==0?-.75:.75,(i&2)==0?-.75:.75);
  blocked+=step(texture(shadowDepth,q.xy+off/512.).r+.00062,q.z);
 }
 return blocked*.25*rim;
}
#include <planet-noise>
#include <planet-material>
#include <atmosphere>
float hash(ivec2 p){
 uint h=uint(p.x)*0x8da6b343u^uint(p.y)*0xd8163841u^seed;
 h=(h^(h>>16u))*0x7feb352du;h=(h^(h>>15u))*0x846ca68bu;
 return float((h^(h>>16u))>>8u)/16777216.;
}
float noise(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(hash(i),hash(i+ivec2(1,0)),t.x),mix(hash(i+ivec2(0,1)),hash(i+ivec2(1,1)),t.x),t.y);
}
// The integer block survives a landing-frame rebase. Only bounded floats
// are used for interpolation, keeping sub-meter detail away from planet-scale
// rounding. All layer cell sizes divide the 8192 m block exactly.
float terrainNoise(vec3 meters,float cell,uint salt){
 vec3 p=meters/cell;
 ivec3 i=ivec3(floor(p))+detailBlock*int(8192./cell);
 vec3 t=fract(p);t=t*t*(3.-2.*t);
 uint s=seed^salt;
 return mix(mix(mix(hash(i,s),hash(i+ivec3(1,0,0),s),t.x),
 mix(hash(i+ivec3(0,1,0),s),hash(i+ivec3(1,1,0),s),t.x),t.y),
 mix(mix(hash(i+ivec3(0,0,1),s),hash(i+ivec3(1,0,1),s),t.x),
 mix(hash(i+ivec3(0,1,1),s),hash(i+ivec3(1,1,1),s),t.x),t.y),t.z);
}
float terrainBand(vec3 meters,float pixel,float cell,uint salt){
 float gain=1.-smoothstep(.2,.8,pixel/cell);
 if(gain<=0.)return .5;
 return mix(.5,terrainNoise(meters,cell,salt),gain);
}
void main(){
 // clip.w is forward distance in metres; reciprocal clip.w is perspective-correct.
 gl_FragDepth=log2(1.+1./gl_FragCoord.w)/25.;
 if(depthOnly){outColor=vec4(0.);return;}
 vec3 geometric=normalize(cross(dFdx(localPos),dFdy(localPos)));
 float highland=smoothstep(1830.,2410.,reliefM)*smoothstep(0.,2.,waterline);
 vec3 n=normalize(mix(geometric,normalize(smoothNormal),highland*.87));
 vec3 relativeWorld=tangentToWorld*cameraRelative;
 // Use the world-space pixel footprint (including foreshortening) to fade
 // each band before it becomes subpixel. Texture settings never move mesh.
 float pixel=max(length(dFdx(relativeWorld)),length(dFdy(relativeWorld)));
 float reliefPixel=max(abs(dFdx(reliefM)),abs(dFdy(reliefM)));

 vec3 worldFragment=worldCamera+relativeWorld/6371000.;
 vec3 wNormal=normalize(worldFragment);
 vec3 base=landAlbedo(wNormal,reliefM);
 float detail=1.-smoothstep(1000.,13000.,height);
 float textures=terrainDetail*detail;
 vec3 ground=base;
 if(textures>0.&&waterline> -1.5){
  vec3 meters=detailOffset+relativeWorld;
  float patches=terrainBand(meters,pixel,512.,66u);
  float ribs=terrainBand(meters,pixel,32.,147u);
  float grains=terrainBand(meters,pixel,4.,315u);
  float speck=terrainBand(meters,pixel,.25,256u);
  float mineral=.31*patches+.27*ribs+.26*grains+.16*speck;
  float lush=smoothstep(.86,1.24,base.g/max(.001,base.r));
  // Hollowed soil in low bands and sparse warm stone in the fine bands.
  vec3 soil=mix(vec3(.79,.74,.66),vec3(.78,.93,.69),lush);
  vec3 stone=mix(vec3(1.34,1.24,1.08),vec3(1.28,1.19,.98),lush);
  vec3 surface=base*mix(soil,stone,smoothstep(.25,.74,mineral));
  if(highland>0.){
   float incline=1.-clamp(dot(n,normalize(vec3(wNormal*tangentToWorld))),0.,1.);
   // Rock breaks through steeper faces; gentler benches retain soil and scree.
   // Warp the exposed layers using the existing world-space noise bands.
   float exposed=highland*smoothstep(.022,.23,incline+(patches-.5)*.07);
   float bed=(reliefM+95.*(patches-.5)+27.*(ribs-.5))/76.;
   float bedGain=(1.-smoothstep(.20,.78,max(reliefPixel,pixel*.55)/76.))
    *(1.-smoothstep(700.,6500.,height));
   float seam=(1.-smoothstep(.07,.26,abs(fract(bed)-.5)))*bedGain;
   vec3 rock=mix(vec3(.122,.105,.095),vec3(.302,.264,.228),smoothstep(.27,.75,mineral));
   float broken=smoothstep(.34,.65,.64*patches+.36*ribs);
   rock=mix(rock,rock*vec3(.59,.64,.68),seam*broken*.41);
   surface=mix(surface,rock,exposed*.85);
  }
  ground=mix(base,surface,textures);
 }
 float daylight=worldDay(wNormal,sun);
 float lit=.035+1.1*daylight*mix(max(.20,dot(wNormal,sun)),max(0.,dot(n,sunLocal))+.10,detail);
 lit*=1.-.49*foliageShadow(localPos)*smoothstep(.12,.27,sunLocal.z)*(1.-smoothstep(80.,123.,height));
 float ocean=1.-smoothstep(-1.5,1.5,waterline);
 vec3 sea=waterAlbedo(waterline);
 float freshwater=step(250.,reliefM);
 sea=mix(sea,vec3(.014,.108,.122),.45*freshwater);
 // The camera-relative term is interpolated at mesh precision; the
 // planet-scale origin phase was reduced on the CPU before upload.
 vec3 phase=wavePhase+relativeWorld*waveVectors;
 vec3 waveSpan=max(abs(dFdx(phase)),abs(dFdy(phase)));
 vec3 wavePixel=waveSpan/vec3(length(waveVectors[0]),length(waveVectors[1]),length(waveVectors[2]));
 vec3 gain=1.-smoothstep(vec3(.6,.18,.07),vec3(4.,1.,.55),wavePixel);
 vec3 worldSlope=waveVectors*(vec3(.24,.06,.016)*cos(phase)*gain);
 vec3 localSlope=worldSlope*tangentToWorld;
 vec3 waterN=normalize(n-vec3(localSlope.xy*waveScale*mix(1.,.55,freshwater),0.));
 vec3 eye=normalize(-cameraRelative);
 float fres=.025+.975*pow(1.-clamp(dot(waterN,eye),0.,1.),5.);
 vec3 skyReflection=mix(vec3(.18,.42,.71),vec3(.075,.24,.63),abs(reflect(-eye,waterN).z));
 float spec=pow(max(0.,dot(waterN,normalize(sunLocal+eye))),86.)*daylight;
 float shore=(1.-smoothstep(0.,mix(16.,4.,freshwater),abs(waterline)))*smoothstep(.77,1.08,sin(phase.x)*.39*waveScale+noise(coords/4.5));
 sea=mix(sea,skyReflection,fres*.78*detail)+spec*vec3(3.1,2.1,1.23)*detail;
 sea=mix(sea,vec3(.71,.81,.82),shore*mix(.62,.19,freshwater))*(.027+.973*daylight);
 vec3 c=mix(ground*lit,sea,ocean);
 vec3 ray=tangentToWorld*normalize(cameraRelative);
 c=atmosphericLight(c,worldCamera,ray,length(cameraRelative)/6371000.,sun,4);
 c*=max(.001,exposure);
 outColor=vec4(pow(c/(1.+c),vec3(1./2.2)),opacity);
}
