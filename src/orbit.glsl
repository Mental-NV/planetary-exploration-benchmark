#version 300 es
precision highp float;
precision highp int;
out vec4 outColor;
#include <scene-output>
uniform vec3 camera;
uniform uint seed;
uniform bool hideSolid;
uniform int cloudSteps, airSteps;
uniform float groundMix,seconds,weather,waveScale,windScale;
uniform vec3 sun;
#include <planet-noise>
#include <cloud-volume>
#include <planet-material>
vec3 sky(vec3 d){
 float latitude=dot(d,normalize(vec3(.15,.84,-.64)));
 float nebula=fbm(d,11.,5,314159u);
 float dust=exp(-abs(latitude+.06*(nebula-.5))*17.);
 // Compact radial profiles vanish before reaching a lattice face.
 // Broaden unresolved stars by the pixel footprint and conserve flux.
 vec3 cell=d*540.,offset=fract(cell)-.5;
 float magnitude=hash(ivec3(floor(cell)),5813u);
 float threshold=.979-.033*dust;
 vec3 stars=vec3(0.);
 if(magnitude>threshold){
  float brightness=(magnitude-threshold)/(1.-threshold);
  float pixel=540.*lens/viewport.y;
  float variance=.013+pixel*pixel/12.;
  float r2=dot(offset,offset);
  float profile=exp(-.5*r2/variance)*(.013/variance)*(1.-smoothstep(.15,.25,r2));
  vec3 tint=mix(vec3(.6,.8,1.),vec3(1.,.77,.57),hash(ivec3(floor(cell)),13u));
  stars=tint*profile*(.018+2.6*pow(brightness,5.));
 }
 float halo=pow(max(0.,dot(d,sun)),220.);
 vec3 c=vec3(.00055,.00094,.0023)+vec3(.025,.022,.035)*dust*nebula*nebula;
 // Leave the Sun, Moon and atmospheric scattering independent.
 float localSun=dot(normalize(camera),sun);
 float daylightAdaptation=smoothstep(-.18,.03,localSun)*
    (1.-smoothstep(19000.,85000.,max(0.,length(camera)-1.)*6371000.));
 float starVisibility=1.-daylightAdaptation;
 return (c+stars)*starVisibility+vec3(1.,.55,.24)*halo*.25;
}
// The moon uses the same metric scale as the planet. A cellular crater
// field gives rim lighting without textures or a mesh.
float craterField(vec3 normal){
 vec3 p=normal*25.;
 ivec3 cell=ivec3(floor(p));
 float crater=0.;
 for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec3 k=cell+ivec3(x,y,z);
  if(hash(k,2134u)<.36)continue;
  vec3 center=vec3(k)+.18+.64*vec3(hash(k,249u),hash(k,813u),hash(k,113u));
  float dist=length(center-p)/mix(.14,.46,hash(k,391u));
  float rim=(dist-.85)*10.;
  crater+=-.33*(1.-smoothstep(.18,.79,dist))+.22*exp(-rim*rim);
 }
 return crater;
}
vec3 moon(vec3 q){
 float m=fbm(q,4.9,5,901u);
 float crater=craterField(q);
 vec3 albedo=mix(vec3(.12,.137,.16),vec3(.52,.51,.47),smoothstep(.32,.68,m));
 return albedo*max(.18,1.+crater)*(.01+1.4*max(0.,dot(q,sun)));
}
#include <atmosphere>
void main(){
 vec3 d=pixelRay();
 vec3 c=sky(d)+vec3(21.,15.,9.)*smoothstep(.999984,.999991,dot(d,sun));
 const vec3 moonCenter=vec3(-45.,-8.,-39.);
 vec3 fromMoon=camera-moonCenter;
 vec2 lunar=hit(fromMoon,d,.2727);
 if(lunar.x>0.)c=moon(normalize(fromMoon+lunar.x*d));
 vec2 p=hideSolid?vec2(-1.):hit(camera,d,1.);
#ifdef EDGE_MASK
 if(p.x<=0.){outColor=vec4(0.,0.,0.,1.);return;}
#endif
 if(p.x>0.){
   vec3 q,deposits;
   vec4 glacier,current;
   vec3 network=projectedWater(camera,d,p.x,q,glacier,deposits,current);
   float h=headwaterRelief(q,elevation(q),glacier.w),sunlit=worldDay(q,sun);
   float grain=noise(q*650.,seed^11u);
   float wet=shoreline(q,h,network);
#ifdef EDGE_MASK
   outColor=surfaceMask(wet);return;
#endif
   vec3 water=waterAlbedo(wet,network,deposits,q);
   float edge=clamp(.65*fwidth(wet),.0025,1.5);
   vec4 cover;
   vec3 land=landAlbedo(q,h,network.z,glacier.w,cover);
   float pixel=6371000.*max(length(dFdx(q)),length(dFdy(q)));
   grain=mix(grain,.5,smoothstep(3500.,9800.,pixel));
   // Shade the canyon relief at regional scale. Fade the dune profile
   // before its wavelength falls below a few drawing-buffer pixels.
   float arid=0.,depth=0.,sand=0.;
   if(cover.w>0.&&h>460.&&h<2450.&&pixel<1300.){
    float rain=fbm(q,7.7,5,seed^753u);
    arid=smoothstep(.60,.71,surfaceHeat(q,h))*(1.-smoothstep(.31,.39,rain))*
     smoothstep(460.,900.,h)*(1.-smoothstep(1850.,2450.,h))*(1.-smoothstep(250.,1300.,pixel));
    if(arid>0.){
     vec3 profile=canyonProfile(q);
     sand=1.-smoothstep(.09,.23,profile.x);
     depth=profile.y;
     if(sand>0.&&pixel<92.){
      float runs=noise(q*3620.,seed^2131u);
      float t=fract(dot(q,vec3(.26,.94,-.21))*(6371000./244.)+4.6*runs+.8*profile.z);
      float dune=min(t/.735,(1.-t)/.265);
      depth+=sand*(dune*dune*(2.-dune)-.33)*(17.+20.*runs)*(1.-smoothstep(25.,92.,pixel));
     }
    }
   }
   vec3 dryPoint=q*(6371000.+arid*depth);
   vec3 dryNormal=cross(dFdx(dryPoint),dFdy(dryPoint));
   if(arid>0.&&dot(dryNormal,dryNormal)>0.){
    dryNormal=normalize(dryNormal)*sign(dot(q,dryNormal));
    float shade=(.20+max(0.,dot(dryNormal,sun)))/(.20+max(0.,dot(q,sun)));
    land=mix(land,mix(vec3(.29,.127,.065),vec3(.45,.288,.137),sand)*shade,arid);
   }
   // A sea-level intersection projects inland stands too far from the
   // view center. Lift just the canopy lookup toward the mesh surface.
   vec3 radial=q;
   if(treeDensity*cover.x>0.&&wet>1.&&pixel<120.){
    float surface=lowlandElevation(q,h);
    if(network.y>0.)surface=mix(surface,network.y+network.x,1.-smoothstep(5.,60.,network.x));
    float t=hit(camera,d,1.+surface/6371000.).x;
    if(t>0.)radial=normalize(camera+t*d);
   }
   float canopy=canopyCover(radial,cover.x,wet,p.x*6371000.,pixel);
   land=canopyAlbedo(land,canopy,surfaceHeat(q,h));
   vec3 albedo=mix(water,land,smoothstep(-edge,edge,wet));
   float waves=waveScale*mix(waveExposure(network),1.,current.w);
   vec3 glint=wet<edge?distantGlint(q,d,p.x*6371000.,waves)*(1.-smoothstep(-edge,edge,wet)):vec3(0.);
   float cloudLight=1.-.53*cloudOcclusion(q,sun);
   c=albedo*(.035+1.1*cloudLight*sunlit*max(.20,dot(q,sun)))*mix(.82,1.18,grain)+glint*cloudLight;
 }
 c=atmosphericLight(c,camera,d,p.x,sun,airSteps);

 outColor=vec4(sceneOutput(c),1.);
}
