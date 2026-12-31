#version 300 es
precision highp float;
precision highp int;
in vec3 localPos,cameraRelative,smoothNormal;

in float reliefM,meshLine;
out vec4 outColor;
#include <scene-output>
uniform vec3 sunLocal;
uniform float height,opacity,seconds,waveScale,terrainDetail;
uniform vec2 horizonDip;
uniform float flatten,coarseCoast;
uniform vec3 detailOffset;
uniform int wakeCount;
uniform vec4 wakeSources[8];
uniform ivec3 detailBlock;
uniform ivec3 soilAnchor;
uniform vec3 soilOffset;
uniform uint seed;
uniform bool depthOnly;
uniform int cloudSteps;
uniform float weather,windScale;
uniform vec3 sun, worldCamera;
uniform mat3 tangentToWorld, waveVectors;
uniform vec3 wavePhase;
uniform bool swellPatch;
uniform vec3 swellInfo,swellPhase;
uniform mat3 swellVectors;
#include <prop-shadow>
#include <ridge-shadow>
#include <planet-noise>
#include <cloud-volume>
#include <cloud-shadow>
#include <planet-material>
#include <atmosphere>
float terrainCloud(vec3 p,vec3 relativeWorld){
 if(weather<=0.||dot(p,sun)<=0.)return 0.;
 if(height>=13000.)return cloudOcclusion(p,sun);
 vec2 uv=shadowUV(worldCamera,sun,relativeWorld);
 vec2 edge=abs(uv-.5);
 float rim=smoothstep(.42,.49,max(edge.x,edge.y));
 if(rim>=1.)return cloudOcclusion(p,sun);
 float shade=cloudMap(uv,p,sun);
 return rim>0.?mix(shade,cloudOcclusion(p,sun),rim):shade;
}
float latticeNoise(vec3 p,ivec3 origin,uint salt){
 ivec3 i=ivec3(floor(p))+origin;
 vec3 t=fract(p);t=t*t*(3.-2.*t);
 uint s=seed^salt;
 return mix(mix(mix(hash(i,s),hash(i+ivec3(1,0,0),s),t.x),
 mix(hash(i+ivec3(0,1,0),s),hash(i+ivec3(1,1,0),s),t.x),t.y),
 mix(mix(hash(i+ivec3(0,0,1),s),hash(i+ivec3(1,0,1),s),t.x),
 mix(hash(i+ivec3(0,1,1),s),hash(i+ivec3(1,1,1),s),t.x),t.y),t.z);
}
#include <outlet>
#include <ground-noise>
#include <bank-stones>
#include <ground-cover>
// The water and the wet margin see the same sky. Broaden the footprint
// on rough stone so its reflection stays softer than the adjacent water.
vec3 reflectedLight(vec3 reflected,float spread){
 float azimuth=dot(reflected.xy,reflected.xy)>1e-10?atan(reflected.y,reflected.x):0.;
 vec2 uv=vec2(azimuth/6.283185307,asin(clamp(reflected.z,0.,1.))/1.570796327);
 vec2 texel=vec2(spread)/vec2(textureSize(reflectedSky,0));
 vec3 encoded=.25*(texture(reflectedSky,uv+texel).rgb+texture(reflectedSky,uv-texel).rgb+
  texture(reflectedSky,uv+vec2(texel.x,-texel.y)).rgb+texture(reflectedSky,uv+vec2(-texel.x,texel.y)).rgb);
 return 4.*encoded*encoded;
}
// GGX reflection for wet banks, damp soil, leaves and glacier ice.
vec3 surfaceReflection(vec3 n,vec3 eye,float r,float damp,float shadow,vec3 fill){
 vec3 halfVector=normalize(eye+sunLocal);
 float v=clamp(dot(n,eye),.01,1.),l=clamp(dot(n,sunLocal),0.,1.);
 float h=clamp(dot(n,halfVector),0.,1.);
 float a2=r*r*r*r;
 float d=1.+h*h*(a2-1.);
 float distribution=a2/(3.141593*d*d);
 float visibility=.5/max(.001,l*sqrt(v*v*(1.-a2)+a2)+v*sqrt(l*l*(1.-a2)+a2));
 float fresnel=.03+.97*pow(1.-clamp(dot(eye,halfVector),0.,1.),5.);
 vec3 sky=fill*damp*(.025+.975*pow(1.-v,5.));
 return sky+vec3(shadow*l*distribution*visibility*fresnel)*waterSun(sunLocal.z);
}
void main(){
 // clip.w is forward distance in metres; reciprocal clip.w is perspective-correct.
 gl_FragDepth=log2(1.+1./gl_FragCoord.w)/25.;
 // At grazing angles even a distant summit can project above the
 // sea-level limb. Let geometry own those pixels throughout the blend.
 float coverage=opacity;
 if(opacity<1.&&(!depthOnly||opacity<=0.)){
  float grazing=dot(normalize(worldCamera),tangentToWorld*normalize(cameraRelative))+horizonDip.x;
  float limb=smoothstep(-horizonDip.y,-.004,grazing);
  coverage=mix(limb*(1.-smoothstep(.85,1.,flatten)),1.,opacity);
  if(coverage<=0.)discard;
 }
 if(depthOnly){outColor=vec4(0.);return;}
 vec3 geometric=normalize(cross(dFdx(localPos),dFdy(localPos)));
 vec3 relativeWorld=tangentToWorld*cameraRelative;
 if(swellInfo.y>0.&&!swellPatch&&meshLine<0.&&length(cross(relativeWorld,normalize(worldCamera)))<128.)discard;
 // Use the world-space pixel footprint (including foreshortening) to fade
 // each band before it becomes subpixel. Texture settings never move mesh.
 float pixel=max(length(dFdx(relativeWorld)),length(dFdy(relativeWorld)));
 float reliefPixel=max(abs(dFdx(reliefM)),abs(dFdy(reliefM)));

 vec3 worldFragment=worldCamera+relativeWorld/6371000.;
 vec3 wNormal=normalize(worldFragment);
 vec4 current,glacier;
 vec3 deposits;
 vec3 network=drainage(wNormal,current,glacier,deposits);
 // Resample narrow coastal features that can fit between distant vertices.
 // At walking distances keep the triangle field used for contact and roots.
 float waterline=meshLine;
 float regional=smoothstep(1000.,4000.,height);
 float tide=shoreStation.w*smoothstep(8.,16.,height);
 // Low triangles can bridge the narrow secondary inlet on Reed. Widen
 // the analytic band only at regional scale, not around contact points.
 float coarse=regional*coarseCoast;
 float refine=max(regional,tide)*(1.-smoothstep(12.+20.*coarse,30.+18.*coarse,abs(meshLine)));
 if(refine>0.){
  vec3 ray=pixelRay();
  float t=hit(worldCamera,ray,1.).x;
  if(t>0.){
   vec3 q,projected;
   vec4 ice,flow;
   float close=tide>0.?1.-smoothstep(200.,850.,t*6371000.):0.;
   float line;
   if(close>=1.){
    vec3 channel=drainage(normalize(worldCamera+t*ray),flow,ice,projected);
    line=outletLine(ray,channel.y);
   }else{
    vec3 shore=projectedWater(worldCamera,ray,t,q,ice,projected,flow);
    line=shoreline(q,elevation(q),shore);
    if(close>0.)line=mix(line,outletLine(ray,shore.y),close);
   }
   waterline=mix(meshLine,line,refine);
   deposits=mix(deposits,projected,refine);
  }
 }
#ifdef EDGE_MASK
 outColor=vec4(surfaceMask(waterline).rgb,coverage);return;
#endif
 float highland=smoothstep(1830.,2410.,reliefM)*smoothstep(0.,2.,waterline);
 vec3 n=swellPatch?normalize(smoothNormal):normalize(mix(geometric,normalize(smoothNormal),highland*.87));
 vec4 zones;
 vec3 base=landAlbedo(wNormal,reliefM,network.z,glacier.w,zones);
 float detail=1.-smoothstep(1000.,13000.,height);
 float textures=terrainDetail*detail;
 vec3 meters=detailOffset+relativeWorld;
 // Anchor fine features to latitude and longitude even when a mesh
 // replacement changes elevation. swellInfo.x holds eye height above
 // mean radius in metres. Recover local height without subtracting radii.
 float rise=dot(relativeWorld,normalize(worldCamera));
 float bend=(dot(relativeWorld,relativeWorld)-rise*rise)/12742000.;
 vec3 floorMeters=meters-wNormal*(swellInfo.x+rise+bend);
 // R (fragmentDirection - eyeDirection), evaluated without differencing
 // planet-scale positions. The curvature correction is for nearby ground.
 vec3 soilPos=soilOffset+(relativeWorld-normalize(worldCamera)*(rise+bend))
  /(1.+(swellInfo.x+rise+bend)/6371000.);
 vec3 ground=base;
 // Let grassland grade into the woodland floor, leaving cliffs, shores,
 // dry basins and snow to their respective materials.
 float grass=(1.-zones.x)*(1.-max(zones.w,max(zones.y,zones.z)))
  *smoothstep(.22,.31,surfaceHeat(wNormal,reliefM))*smoothstep(55.,94.,reliefM)
  *(1.-smoothstep(2100.,2700.,reliefM))*smoothstep(.73,.94,dot(tangentToWorld*normalize(smoothNormal),wNormal));
 float floorWeight=(zones.x+grass)*textures*smoothstep(3.,7.,waterline)*(1.-smoothstep(.18,.85,pixel));
 float frost=max(zones.y,zones.z)*textures*smoothstep(2.,6.,waterline);
 float desert=zones.w*textures*smoothstep(80.,290.,waterline);
 float microHeight=0.,roughness=.9,moisture=0.,talus=0.,cliff=0.;
 if(textures>0.&&waterline> -1.5){
  float patches=terrainBand(meters,pixel,512.,66u);
  float ribs=terrainBand(meters,pixel,32.,147u);
  float grains=terrainBand(meters,pixel,4.,315u);
  float speck=terrainBand(meters,pixel,.25,256u);
  float mountain=highland*(1.-max(zones.w,max(zones.y,zones.z)));
  float fold=.5,fabric=.5;
  if(mountain>0.){
   // Compress the grain along the radial axis, following the height
   // of the bed. The broad folds warp the finer joint pattern.
   fold=rockBand(meters,pixel,512.,1481u);
   vec3 layered=meters+wNormal*(1.35*reliefM+88.*(fold-.5)+51.*(patches-.5));
   float joints=rockBand(layered,pixel*1.65,128.,1487u);
   vec3 cracks=layered+vec3(19.,-8.,12.)*(joints-.5);
   fabric=rockBand(cracks,pixel*1.8,32.,1489u);
   ribs=mix(ribs,.52*joints+.48*fabric,mountain);
   grains=mix(grains,fabric,mountain*.45);
  }
  float driftBand=.5,rippleBand=.5;
  if(frost>0.){
   vec3 driftPos=floorMeters+vec3(19.,-11.,26.)*(patches-.5);
   driftBand=snowDrift(driftPos,pixel,128.,1511u);
   rippleBand=snowDrift(driftPos+vec3(3.,-4.,5.)*(driftBand-.5),pixel,32.,1517u);
   ribs=mix(ribs,driftBand,max(zones.y,zones.z));
  }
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
   float bed=(reliefM+95.*(patches-.5)+53.*mountain*(fold-.5)+27.*(ribs-.5))/76.;
   float bedGain=(1.-smoothstep(.20,.78,max(reliefPixel,pixel*.55)/76.))
    *(1.-smoothstep(700.,6500.,height));
   float seam=(1.-smoothstep(.07,.26,abs(fract(bed)-.5)))*bedGain;
   vec3 rock=mix(vec3(.122,.105,.095),vec3(.302,.264,.228),smoothstep(.27,.75,mineral));
   float broken=smoothstep(.34,.65,.64*patches+.36*ribs);
   rock=mix(rock,rock*vec3(.59,.64,.68),seam*broken*.41);
   cliff=exposed*mountain*textures*bedGain;
   if(cliff>0.){
    float bands=noise(vec3(bed*2.7,2.,4.),seed^1493u);
    // Fractures cut across the bedding. Project the larger joints onto
    // the mean sphere so they extend down the steepest slopes.
    vec3 split=floorMeters+vec3(18.,-11.,26.)*(fold-.5)+vec3(6.,4.,-7.)*(ribs-.5);
    float joint=rockBand(split,pixel,256.,1499u);
    float block=rockBand(split,pixel,64.,1501u);
    float fissure=.78*joint+.22*block;
    float cut=(1.-smoothstep(.014,.092+.002*pixel,abs(fissure-.48)))*(1.-smoothstep(3.,16.,pixel));
    float ledge=smoothstep(.22,.78,bands+.24*(ribs-.5));
    vec3 body=mix(vec3(.64,.69,.74),vec3(1.43,1.23,1.03),.66*block+.34*fold);
    body*=.88+.24*ledge+.44*(joint-.5)-.38*cut;
    rock*=mix(vec3(1.),body,mountain*bedGain);
    float fracture=4.4*(joint-.5)+2.8*(block-.5)+1.2*(fabric-.5)+1.8*ledge-.95*seam-1.6*cut;
    microHeight=fracture*smoothstep(0.,.26,cliff);
    roughness=mix(roughness,.87-.19*ledge,cliff);
   }
   surface=mix(surface,rock,exposed*.85);
   talus=mountain*textures
    *smoothstep(2300.,2850.,reliefM)*(1.-smoothstep(.165,.35,incline))
    *smoothstep(5.,10.,waterline);
  }
  ground=mix(base,surface,textures);
  if(desert>0.){
   vec3 profile=canyonProfile(wNormal);
   n=normalize(mix(n,smoothNormal,mix(.32,.90,smoothstep(90.,380.,length(cameraRelative)))*desert));
   float incline=1.-clamp(dot(tangentToWorld*n,wNormal),0.,1.);
   float sand=(1.-smoothstep(.09,.23,profile.x))*(1.-smoothstep(.11,.38,incline));
   float face=smoothstep(.055,.27,incline);
   float layers=reliefM+34.*patches+4.*ribs+1.4*grains;
   float strata=.5+(noise(vec3(layers/27.,2.,17.),seed^2171u)-.5)*(1.-smoothstep(5.,25.,reliefPixel));
   float seam=smoothstep(.58,.93,noise(vec3(layers/5.4,1.,4.),seed^2177u))*(1.-smoothstep(.6,4.,reliefPixel));
   float breaks=terrainBand(meters,pixel,128.,2183u);
   vec3 sandstone=mix(vec3(.114,.038,.015),vec3(.53,.295,.141),.41*strata+.31*mineral+.28*breaks);
   sandstone*=1.-.44*seam;
   vec3 rubble=mix(vec3(.12,.066,.034),vec3(.41,.235,.12),mineral);
   float sandPatch=soilBand(soilPos,pixel,4,256u);
   vec3 eroded=mix(rubble,sandstone,face)*(.54+.56*grains+.36*sandPatch);
   talus+=desert*(1.-sand)*(1.-face);
   float grainsFine=soilBand(soilPos,pixel,64,951u);
   // Use an integer number of ripples per origin block, so that a
   // landing-frame replacement preserves the phase at ground level.
   float rippleGain=1.-smoothstep(.025,.12,pixel);
   float ripple=.5+.5*sin(6.2831853*dot(soilPos,vec3(1.,4.,-1.))+7.*grains+2.6*sandPatch);
   float wind=rippleGain*(ripple-.5);
   vec3 drift=mix(vec3(.30,.149,.063),vec3(.62,.425,.216),.46*ribs+.23*grains+.31*grainsFine);
   drift*=1.+.21*wind+.26*(soilBand(soilPos,pixel,128,953u)-.5);
   ground=mix(ground,mix(eroded,drift,sand),desert);
   microHeight=desert*mix(.061*sandPatch+.18*grains-.045*seam,.009*wind+.0015*grainsFine,sand);
   roughness=mix(.75,.94,sand);
  }
  if(floorWeight>0.){
   // Follow the same 152 m stand density as plantForCell. Humus is
   // exposed in openings between cushions of moss.
   float meadow=grass/(zones.x+grass);
   float stand=noise(wNormal*(6371000./152.),seed^0xb731u);
   // Match the 24 m patches that control the grass clumps above the soil.
   if(meadow>0.)stand=mix(stand,terrainNoise(floorMeters,24.,0x8891u),meadow);
   float fleck=terrainBand(floorMeters,pixel,.25,256u);
   float tufts=terrainBand(floorMeters,pixel,.0625,783u);
   float grit=terrainBand(floorMeters,pixel,.015625,447u);
   float fuzz=terrainBand(floorMeters,pixel,.0078125,462u);
   float pores=.29*fleck+.32*tufts+.24*grit+.15*fuzz;
   float moistureBias=.39*(grains-.5)+.22*(stand-.5);
   float moss=smoothstep(.375,.58,pores+moistureBias);
   vec3 earth=mix(vec3(.029,.015,.008),vec3(.183,.092,.044),smoothstep(.26,.75,pores));
   vec3 turf=mix(vec3(.035,.058,.013),vec3(.13,.21,.046),smoothstep(.24,.73,pores));
   if(meadow>0.){
    float green=smoothstep(.33,.63,.54*stand+.25*grains+.21*fleck);
    vec3 field=mix(vec3(.23,.144,.045),vec3(.068,.166,.022),green);
    turf=mix(turf,field*(.41+.76*tufts+.52*grit),meadow);
    moss=mix(moss,smoothstep(.296,.46,pores+moistureBias),meadow);
   }
   vec3 bed=mix(earth,turf,moss)*(.45+.56*grit+.54*fuzz);
   float gain=1.-smoothstep(.004,.024,pixel);
   float cover=0.;
   if(gain>0.){
    float density=clamp(.09+.65*stand+1.35*(fleck-.5)+.37*meadow,0.,1.);
    vec4 leaf=leafLayer(floorMeters,wNormal,pixel,density,meadow)*gain;
    cover=leaf.x;
    float tint=leaf.y/max(.001,cover);
    vec3 dry=mix(mix(vec3(.091,.027,.009),vec3(.45,.218,.048),tint),
                 mix(vec3(.125,.098,.021),vec3(.45,.342,.085),tint),meadow);
    bed=mix(bed*(1.-.52*leaf.w),dry*(.65+.70*grit),cover);
    microHeight=leaf.z;
   }
   moisture=.68*(1.-moss)*(1.-cover);
   roughness=mix(mix(.64,.94,moss),.46,cover);
   floorWeight*=mix(.61+.39*smoothstep(.12,.49,stand),.94,meadow);
   float cushion=smoothstep(.31,.67,.55*fleck+.45*tufts+moistureBias);
   microHeight+=.023*cushion+(.010+.009*meadow)*tufts+(.005*grit+.002*fuzz)*(1.-cover);
   ground=mix(ground,bed,floorWeight);
  }
  talus*=1.-smoothstep(.09,.49,pixel);
  if(talus>0.){
   float fines=soilBand(soilPos,pixel,64,961u);
   float grit=soilBand(soilPos,pixel,128,963u);
   float clumps=soilBand(soilPos,pixel,8,969u);
   float incline=1.-clamp(dot(tangentToWorld*n,wNormal),0.,1.);
   float loose=smoothstep(.31,.67,.53*grains+.47*clumps+incline+.12*desert);
   vec3 dust=mix(base*vec3(.85,.65,.49),vec3(.17,.13,.099),loose);
   dust=mix(dust,vec3(.19,.084,.037),desert);
   dust*=.28+.61*clumps+.52*fines+.46*grit;
   float relief=.027*clumps+.003*fines+.00085*grit;
   float facets=0.;
   for(int i=0;i<2;i++){
    int frequency=i==0?16:4;
    float gain=1.-smoothstep(.03,.16,pixel*float(frequency));
    if(gain<=0.)continue;
    vec4 chip=screeLayer(soilPos,wNormal,pixel,frequency);
    float tint=chip.y/max(.001,chip.x);
    float scatter=gain*smoothstep(-.14,.42,loose);
    float cover=chip.x*scatter;
    vec3 stone=mix(vec3(.066,.06,.059),vec3(.305,.288,.259),tint);
    stone*=mix(vec3(1.),vec3(1.13,.62,.34),desert)*(.50+.54*fines+.46*grit);
    dust=mix(dust*(1.-.56*chip.w*scatter),stone,cover);
    relief+=chip.z*gain*(.24+.52*loose);
    facets=max(facets,cover);
   }
   ground=mix(ground,dust,talus);
   microHeight=mix(microHeight,relief,talus);
   roughness=mix(roughness,mix(.92,.56,facets),talus);
  }
  if(frost>0.){
   n=normalize(mix(n,normalize(smoothNormal),.96*zones.z));
   vec3 normal=tangentToWorld*n;
   float steep=1.-clamp(dot(normal,wNormal),0.,1.);
   float pole=(normal.y-wNormal.y)*sign(wNormal.y);
   float powder=soilBand(soilPos,pixel,16,1129u);
   float crystals=soilBand(soilPos,pixel,128,1133u);
   speck=soilBand(soilPos,pixel,4,256u);
   grains=terrainBand(floorMeters,pixel,4.,315u);
   float drift=.38*patches+.27*ribs+.21*grains+.14*speck;
   // Catch looser snow on slopes facing downwind. Windward ridges
   // lose snow and expose a harder crust.
   float lee=dot(normal-wNormal,vec3(-.587,0.,.81));
   float snow=zones.y+.91*(drift-.5)+.22*pole-.95*steep+.31*lee;
   float crest=smoothstep(.32,.68,.67*driftBand+.33*rippleBand+.19*lee);
   float packed=smoothstep(.22,.72,.38*speck+.39*powder+.23*(1.-crest));
   vec3 dust=mix(vec3(.74,.82,.86),vec3(.48,.63,.71),packed);
   dust*=.68+.46*crystals+.18*powder;
   float snowCover=smoothstep(.22,.88,snow);
   vec3 bedrock=mix(vec3(.086,.079,.081),vec3(.31,.28,.24),mineral);
   vec3 frozen=mix(bedrock,dust,snowCover);
   float height=(.34*(crest-.5)+.13*(rippleBand-.5))*snowCover+.024*speck+.008*powder+.002*crystals;
   float bare=0.;
   if(zones.z>0.){
    // Broad crevasses, smaller splits and hairline cracks all remain
    // fixed to the glacier as new triangles arrive underneath it.
    // Choose once per basin so no projection seam can cross the ice.
    vec3 axis=abs(glacier.xyz);
    // A 256 m block contains whole cells even at the coarsest scale.
    ivec3 tile=(soilAnchor+ivec3(128))>>8;
    vec3 localIce=soilPos+vec3(soilAnchor-tile*256);
    vec2 p=localIce.xz;
    ivec2 block=tile.xz;
    if(axis.z>max(axis.x,axis.y)){p=localIce.xy;block=tile.xy;}
    else if(axis.x>axis.y){p=localIce.yz;block=tile.yz;}
    float split=fracture(p,block,pixel,128.,.09*(ribs-.5),1670u);
    float crack=fracture(p.yx,block.yx,pixel,8.,.06*(grains-.5),721u);
    float hair=fracture(p,block,pixel,.5,.08*(powder-.5),871u);
    float fissure=max(split,max(.78*crack,.55*hair));
    bare=zones.z*(1.-smoothstep(.61,.88,drift+.21*zones.y+.11*powder-.3*fissure));
    vec3 core=mix(vec3(.028,.155,.245),vec3(.36,.67,.73),smoothstep(.21,.76,.53*grains+.47*speck));
    // Flecks of trapped air brighten bands of cloudy ice. Resolve
    // individual inclusions only within a few metres of the surface.
    float air=soilBand(soilPos,pixel,64,1147u);
    float flecks=smoothstep(.57,.84,air+.19*(powder-.5));
    core*=.72+.24*crystals+.32*powder;
    core=mix(core,vec3(.69,.87,.94),flecks*(.16+.29*speck));
    core=mix(core,vec3(.006,.042,.085),fissure);
    frozen=mix(frozen,core,bare);
    height=mix(height,.34*grains+.037*speck+.002*powder+.0012*crystals-.005*hair-.036*crack-.51*split,bare);
   }
   microHeight=mix(microHeight,height,smoothstep(0.,.1,frost));
   moisture=bare;
   roughness=mix(.92-.27*packed,.27+.19*powder,bare);
   ground=mix(ground,frozen,frost);
  }
 }
 // Beyond the mesh ranges use the expected cover of the stand. Displace
 // its shading normal at crown scale only where the pixel resolves it.
 float canopy=canopyCover(wNormal,zones.x,waterline,length(cameraRelative),pixel);
 float slope=dot(geometric,wNormal*tangentToWorld);
 canopy*=mix(smoothstep(.82,.92,slope),1.,smoothstep(2600.,4200.,height));
 float crownGain=canopy*(1.-smoothstep(1.,5.,pixel));
 if(canopy>0.){
  ground=canopyAlbedo(ground,canopy,surfaceHeat(wNormal,reliefM));
  if(crownGain>0.){
   float crowns=.52*terrainBand(floorMeters,pixel,4.,1813u)+.26*terrainBand(floorMeters,pixel,8.,1823u)
               +.22*terrainBand(floorMeters,pixel,2.,1829u);
   float tufts=smoothstep(.34,.67,crowns);
   ground*=1.+crownGain*(tufts-.5)*1.1;
   microHeight+=4.*crownGain*tufts;
  }
 }
 float daylight=worldDay(wNormal,sun);
 float shadowLight=(1.-.53*terrainCloud(worldFragment,relativeWorld))*(1.-.62*ridgeShade(localPos,n,sunLocal,height));
 vec3 eye=normalize(-cameraRelative);
 vec3 groundN=n;
 // Recover a tangent gradient from the scalar relief, with derivatives
 // evaluated outside the material branches to retain complete pixel quads.
 vec3 dx=dFdx(cameraRelative),dy=dFdy(cameraRelative);
 vec3 u=cross(dy,n),v=cross(n,dx);
 float reliefWeight=max(cliff,max(max(desert,talus),max(floorWeight,frost)));
 vec3 gradient=(dFdx(microHeight)*u+dFdy(microHeight)*v)/max(1.e-9,abs(dot(dx,u)));
 float normalWeight=max(reliefWeight,crownGain);
 if(normalWeight>0.)groundN=normalize(n-normalWeight*gradient/max(1.,1.4*length(gradient)));
 // Deposit gravel on the inside of a bend. Cut banks expose a narrower,
 // darker strip. Keep the wet edge attached to the original mesh line.
 float bankWidth=1.;
 float cut=deposits.y*max(0.,-deposits.x);
 if(deposits.y>0.&&abs(waterline)<6.){
  float bars=.68*terrainBand(meters,pixel,256.,1642u)+.32*terrainBand(meters,pixel,32.,237u);
  bankWidth=mix(1.,clamp(.65+.43*deposits.x+.84*(bars-.5),.18,1.4),deposits.y);
 }
 float bank=textures*(1.-smoothstep(1.2,4.2,abs(waterline)/bankWidth));
 float damp=0.;
 if(bank>0.){
  float patches=terrainBand(meters,pixel,2.,264u);
  float grain=terrainBand(meters,pixel,.03125,562u);
  float grit=terrainBand(meters,pixel,.125,567u);
  vec3 sand=mix(vec3(.095,.064,.043),vec3(.39,.297,.20),.46*patches+.27*grit+.27*grain);
  float silt=deposits.y*max(0.,deposits.x);
  sand*=mix(vec3(1.),vec3(1.13,.97,.78),silt);
  sand=mix(sand,vec3(.063,.057,.046)*(.63+.8*grit),cut*.85);
  float resolve=1.-smoothstep(.012,.065,pixel);
  if(resolve>0.){
   vec3 slope;
   float sandGrain=terrainBand(meters,pixel,.0078125,931u);
   vec3 drift=.025*(vec3(grit,grain,terrainBand(meters,pixel,.0625,218u))-.5);
   vec4 pebbles=bankStones(meters+drift,wNormal,.125,pixel,slope);
   float cover=resolve*smoothstep(.15,.55,patches);
   vec3 rock=mix(vec3(.050,.052,.054),vec3(.41,.37,.31),pebbles.z);
   rock*=vec3(.44+.50*grain+.33*grit)+vec3(.22,.13,.06)*fract(33.*pebbles.z);
   sand=mix(sand,mix(sand*.55,rock,pebbles.w),cover)*(.58+.84*sandGrain);
   groundN=normalize(n+bank*cover*.85*(slope*tangentToWorld));
  }
  damp=1.-smoothstep(.035,.68,waterline+.2*(patches-.5)+.07*(grit-.5));
  ground=mix(ground,sand*mix(1.,.43,damp),bank);
 }
 float blocked=foliageShadow(localPos,.00062)*smoothstep(.12,.27,sunLocal.z)*(1.-smoothstep(80.,123.,height));
 // Retain diffuse sky fill under a canopy. Only the visible fraction of
 // the sun can produce a direct highlight on a pebble or a wave.
 float diffuse=1.1*shadowLight*daylight*mix(max(.20,dot(wNormal,sun)),max(0.,dot(groundN,sunLocal))+.10,detail);
 float lit=.035+diffuse*(1.-.53*blocked);
 float beam=shadowLight*(1.-blocked);
 float edge=clamp(.65*fwidth(waterline),.0025,1.5);
 float ocean=1.-smoothstep(-edge,edge,waterline);
 vec3 sea=waterAlbedo(waterline,network,deposits,wNormal);
 float freshwater=freshwaterWeight(network);
 // The camera-relative term is interpolated at mesh precision; the
 // planet-scale origin phase was reduced on the CPU before upload.
 vec3 phase=wavePhase+relativeWorld*waveVectors;
 vec3 waveSpan=max(abs(dFdx(phase)),abs(dFdy(phase)));
 vec3 wavePixel=waveSpan/vec3(length(waveVectors[0]),length(waveVectors[1]),length(waveVectors[2]));
 vec3 gain=1.-smoothstep(vec3(.6,.18,.07),vec3(4.,1.,.55),wavePixel);
 // Break up parallel wave fronts with planet-fixed noise. The two
 // shorter waves lose coherence first as the pixel footprint grows.
 vec3 warp=vec3(terrainBand(meters,pixel,8.,735u),terrainBand(meters,pixel,2.,314u),
                terrainBand(meters,pixel,1.,173u))-.5;
 phase+=warp*vec3(5.,4.,3.);
 // Retain broad variation between wave groups after the finer warp
 // filters out. Otherwise a single periodic glint dominates river views.
 if(ocean>0.&&pixel>.25&&gain.x>0.){
  float group=terrainBand(meters,pixel,32.,946u)-.5;
  float drift=terrainBand(meters,pixel,128.,629u)-.5;
  phase.x+=smoothstep(.25,1.4,pixel)*(11.*group+18.*drift);
 }
 vec3 worldSlope=waveVectors*(vec3(.17,.055,.022)*cos(phase)*gain);
 worldSlope+=vec3(warp.z,warp.x,warp.y)*.12;
 if(ocean>0.&&pixel<.2&&freshwater<1.){
  vec3 drift=meters+vec3(.24,0.,-.33)*seconds;
  float a=terrainBand(drift,pixel,.25,172u)-.5;
  float b=terrainBand(drift,pixel,.125,212u)-.5;
  worldSlope+=vec3(a,b,.5*(a-b))*.125*(1.-freshwater);
 }
 float exposure=waveExposure(network);
 worldSlope*=exposure;
 float foam=0.;
 float river=current.w*(1.-smoothstep(.25,.8,pixel));
 if(river>0.&&ocean>0.){
  float speed=length(current.xyz);
  vec3 stream=currentMaterial(meters,current.xyz,pixel);
  vec3 chop=stream-.5;
  float riffles=smoothstep(.35,2.4,speed);
  worldSlope=mix(worldSlope,worldSlope*.12+chop*mix(.10,.24,riffles),river);
  float streak=.48*stream.x+.34*stream.y+.18*stream.z;
  foam=river*smoothstep(.615,.81,streak)*(.30+.55*riffles)*min(waveScale,1.);
  if(wakeCount>0){
   vec2 flow=normalize((current.xyz*tangentToWorld).xy);
   foam=max(foam,river*min(waveScale,1.)*rockWake(flow,stream,pixel));
  }
 }
 vec3 localSlope=worldSlope*tangentToWorld;
 // The last graded reach meets a horizontal sea. Fade the geometric
 // slope into the radial normal before it reaches that last triangle.
 float outlet=deposits.y*(1.-smoothstep(1.,16.,network.y));
 vec3 meanWaterN=normalize(mix(n,smoothNormal,outlet));
 vec3 waterN=normalize(meanWaterN-vec3(localSlope.xy*waveScale,0.));
 float fres=.025+.975*pow(1.-clamp(dot(waterN,eye),0.,1.),5.);
 vec3 skyReflection=vec3(0.);
 if(ocean>0.&&detail>0.){
  vec3 reflected=reflect(-eye,normalize(mix(meanWaterN,waterN,.42)));
  // Four bilinear taps span the jitter pattern of the cloud march.
  skyReflection=reflectedLight(reflected,.72);
 }
 vec3 glint=vec3(0.);
 if(ocean>0.){
  // Match the unresolved glint to the same shelter as the resolved
  // slopes. Flowing water keeps its own current-driven roughness.
  float waves=waveScale*mix(exposure,1.,current.w);
  float farWeight=smoothstep(1000.,4200.,max(height,length(cameraRelative)));
  if(farWeight<1.){
   float calm=pow(clamp(dot(reflect(-eye,waterN),sunLocal),0.,1.),32000.);
   float rough=pow(clamp(dot(waterN,normalize(sunLocal+eye)),0.,1.),86.);
   glint=mix(calm,rough,smoothstep(0.,.5,waves))*vec3(3.1,2.1,1.23)*waterSun(dot(wNormal,sun));
  }
  if(farWeight>0.){
   // Use the orbital intersection at sea. Faceted triangles can shift a
   // narrow reflection by several pixels on a grazing ray.
   vec3 ray=pixelRay(),radial=wNormal;
   float t=hit(worldCamera,ray,1.).x;
   if(t>0.&&network.y<=0.)radial=normalize(worldCamera+t*ray);
   glint=mix(glint,distantGlint(radial,ray,t>0.?t*6371000.:length(cameraRelative),waves),farWeight);
  }
 }
 // Deep crests follow the displacement pass. Across shoals, bend the
 // incoming fronts with depth and planet-fixed variation in the bed.
 float salt=(1.-max(freshwater,current.w))*(1.-smoothstep(1.,6.,pixel));
 if(ocean>0.&&waveScale>0.&&salt>0.){
  vec3 longWave=swellPhase+relativeWorld*swellVectors;
  float shoal=1.-smoothstep(1.,15.,-waterline);
  float group=terrainBand(meters,pixel,32.,946u)-.5;
  float shallows=1.-smoothstep(15.,145.,-waterline);
  if(shallows>0.){
   float sandbar=terrainBand(meters,pixel,64.,723u)-.5;
   float ripple=terrainBand(meters,pixel,16.,742u)-.5;
   float bend=9.*sandbar+5.*group+2.7*ripple;
   longWave+=shallows*(vec3(.99,1.25,1.47)*(bend-3.1*shoal)+
    vec3(1.,-1.,.4)*(3.*group+2.*ripple));
  }
  float crest=dot(sin(longWave),vec3(.55,.285,.165));
  float wash=dot(sin(longWave+vec3(.92,1.10,1.28)),vec3(.55,.285,.165));
  float flecks=.46*terrainBand(meters,pixel,4.,946u)+.32*terrainBand(meters,pixel,.5,372u)
              +.22*terrainBand(meters,pixel,.125,343u);
  float cap=smoothstep(.87,1.20,.86*crest+.33*group+1.18*(flecks-.5)+.085*waveScale);
  float breaker=smoothstep(.61,.95,max(crest,.68*wash)*.59+flecks+.45*group);
  float lace=(1.-smoothstep(0.,1.4,-waterline))*smoothstep(.48,.81,flecks+.31*wash);
  foam=max(foam,salt*min(1.,waveScale)*max(cap*.84,shoal*max(breaker*.77,lace*.8)));
 }
 sea*=mix(.47,1.,shadowLight);
 // Attenuate the bed along the optical path. Reflections remain on top.
 float path=max(0.,-waterline)/max(.18,dot(eye,waterN));
 vec3 transmission=exp(-path*vec3(1.45,.87,.68));
 sea=mix(sea,ground*lit,bank*transmission);
 float ambient=.027+.973*daylight;
 sea=mix(sea*ambient,skyReflection,fres*detail);
 sea+=glint*beam;
 sea=mix(sea,vec3(.71,.81,.82)*ambient,foam);
 vec3 dry=ground*lit;
 if(bank>0.&&ocean<1.){
  float rough=mix(.77,.30,damp);
  vec3 bounce=vec3(0.);
  if(damp>0.){
   vec3 reflected=reflect(-eye,groundN);
   float smoothness=1.-rough;
   bounce=reflectedLight(reflected,12.*rough)*smoothstep(-.1,.08,reflected.z)*smoothness*smoothness;
  }
  dry+=bank*daylight*surfaceReflection(groundN,eye,rough,damp,beam,bounce);
 }
 if(reliefWeight>0.)dry+=reliefWeight*daylight*surfaceReflection(groundN,eye,roughness,moisture,beam,vec3(.11,.18,.25));
 vec3 c=mix(dry,sea,ocean);
 vec3 ray=tangentToWorld*normalize(cameraRelative);
 c=atmosphericLight(c,worldCamera,ray,length(cameraRelative)/6371000.,sun,4);

 outColor=vec4(sceneOutput(c),coverage);
}
