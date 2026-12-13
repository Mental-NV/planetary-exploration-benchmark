#version 300 es
precision highp float;
precision highp int;
in vec3 localPos,cameraRelative,smoothNormal;
in vec2 coords;
in float reliefM,waterline;
out vec4 outColor;
uniform vec3 sunLocal;
uniform float height,opacity,seconds,exposure,waveScale;
uniform uint seed;
uniform bool depthOnly;
uniform int cloudSteps;
uniform float weather;
uniform vec3 sun, worldCamera;
uniform mat3 tangentToWorld, shadowBasis;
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
void main(){
 if(depthOnly){outColor=vec4(0.);return;}
 vec3 geometric=normalize(cross(dFdx(localPos),dFdy(localPos)));
 float highland=smoothstep(1830.,2410.,reliefM)*smoothstep(0.,2.,waterline);
 vec3 n=normalize(mix(geometric,normalize(smoothNormal),highland*.87));
 // Suppress sub-pixel procedural grain instead of letting it shimmer
 // through the regional-to-ground transition.
 float pixel=max(length(dFdx(coords)),length(dFdy(coords)));
 float moisture=noise(coords/7100.)*.36+noise(coords/961.)*.40;
 moisture+=mix(.5,noise(coords/124.),1.-smoothstep(27.,61.,pixel))*.24;
 float mineral=mix(.5,noise(coords/2.5),1.-smoothstep(.6,2.,pixel))*.72
              +mix(.5,noise(coords/29.),1.-smoothstep(7.,22.,pixel))*.28;
 float onlyNear=1.-smoothstep(.016,.09,pixel);
 float dirt=smoothstep(.31,.66,moisture+.14*n.z);
 vec3 rock=mix(vec3(.10,.066,.036),vec3(.29,.215,.126),mineral);
 vec3 moss=mix(vec3(.038,.088,.021),vec3(.151,.225,.064),mineral);
 vec3 worldFragment=worldCamera+tangentToWorld*cameraRelative/6371000.;
 vec3 wNormal=normalize(worldFragment);
 vec3 base=landAlbedo(wNormal,reliefM);
 float detail=1.-smoothstep(1000.,13000.,height);
 // The local texture adds relief and color variation without overriding
 // the broad material of the biome (notably snow, sand, and dry rock).
 float lush=smoothstep(.86,1.24,base.g/max(.001,base.r));
 vec3 textureHue=mix(rock,moss,lush);
 vec3 ground=base*(.79+.42*mineral+.13*dirt*lush);
 ground=mix(ground,textureHue,detail*lush*.25);
 float ravine=highland*smoothstep(.03,.30,1.-dot(n,normalize(vec3(wNormal*tangentToWorld))));
 ground=mix(ground,mix(vec3(.145,.108,.085),vec3(.30,.248,.199),mineral),ravine*.72);
 ground*=mix(1.,.72+noise(coords/.07)*.55,onlyNear);
 float daylight=worldDay(wNormal,sun);
 float lit=.035+1.1*daylight*mix(max(.20,dot(wNormal,sun)),max(0.,dot(n,sunLocal))+.10,detail);
 lit*=1.-.49*foliageShadow(localPos)*smoothstep(.12,.27,sunLocal.z)*(1.-smoothstep(80.,123.,height));
 float ocean=1.-smoothstep(-1.5,1.5,waterline);
 vec3 sea=waterAlbedo(waterline);
 float freshwater=step(250.,reliefM);
 sea=mix(sea,vec3(.014,.108,.122),.45*freshwater);
 vec2 k0=vec2(.41,.27),k1=vec2(-.65,1.31),k2=vec2(2.77,.84);
 float phase0=dot(coords,k0)+seconds*2.35;
 float phase1=dot(coords,k1)-seconds*3.8;
 float phase2=dot(coords,k2)+seconds*5.25;
 vec2 slope=.24*k0*cos(phase0)*(1.-smoothstep(.6,4.,pixel))
           +.06*k1*cos(phase1)*(1.-smoothstep(.18,1.,pixel))
           +.016*k2*cos(phase2)*(1.-smoothstep(.07,.55,pixel));
 vec3 waterN=normalize(n-vec3(slope*waveScale*mix(1.,.55,freshwater),0.));
 vec3 eye=normalize(-cameraRelative);
 float fres=.025+.975*pow(1.-clamp(dot(waterN,eye),0.,1.),5.);
 vec3 skyReflection=mix(vec3(.18,.42,.71),vec3(.075,.24,.63),abs(reflect(-eye,waterN).z));
 float spec=pow(max(0.,dot(waterN,normalize(sunLocal+eye))),86.)*daylight;
 float shore=(1.-smoothstep(0.,mix(16.,4.,freshwater),abs(waterline)))*smoothstep(.77,1.08,sin(phase0)*.39*waveScale+noise(coords/4.5));
 sea=mix(sea,skyReflection,fres*.78*detail)+spec*vec3(3.1,2.1,1.23)*detail;
 sea=mix(sea,vec3(.71,.81,.82),shore*mix(.62,.19,freshwater))*(.027+.973*daylight);
 vec3 c=mix(ground*lit,sea,ocean);
 vec3 ray=tangentToWorld*normalize(cameraRelative);
 c=atmosphericLight(c,worldCamera,ray,length(cameraRelative)/6371000.,sun,4);
 c*=max(.001,exposure);
 outColor=vec4(pow(c/(1.+c),vec3(1./2.2)),opacity);
}
