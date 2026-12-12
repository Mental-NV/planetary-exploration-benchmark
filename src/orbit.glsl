#version 300 es
precision highp float;
precision highp int;
out vec4 outColor;
uniform vec2 viewport;
uniform vec3 camera, rightDir, upDir, forwardDir;
uniform uint seed;
uniform int cloudSteps, airSteps;
uniform float lens, groundMix,seconds,weather,exposure,waveScale,windScale;
uniform vec3 sun,lakeCenter,lakeEast,lakeNorth;
uniform vec4 lakeParams; // width, length, depth, and surface elevation in metres
float signedLake(vec3 d){
 if(lakeParams.x<=0.||dot(d,lakeCenter)<.99996)return 10000.;
 vec2 p=vec2(dot(d,lakeEast),dot(d,lakeNorth))*6371000./lakeParams.xy;
 float shape=length(p+vec2(.14*sin(2.6*p.y),.12*sin(3.2*p.x)))+.052*sin(p.x*5.3+p.y*3.7)+.035*sin(p.y*6.7-p.x*3.7);
 return (shape-1.)*lakeParams.z;
}
// Mirror the metre-scale river profile in inland-water.js. The regional
// intersection uses one height refinement; full relief is drawn by the mesh.
vec2 riverProfile(vec3 d){
 if(lakeParams.x<=0.||dot(d,lakeCenter)<.99996)return vec2(10000.,0.);
 vec2 p=vec2(dot(d,lakeEast),dot(d,lakeNorth))*6371000.;
 float len=lakeParams.y, x0=lakeParams.x*.48;
 if(p.y<len*.45||p.y>len*2.52||abs(p.x-x0)>5300.)return vec2(10000.,0.);
 float cx=x0+1550.*sin((p.y-len*.55)/2700.)+660.*sin(p.y/1450.);
 float width=mix(1380.,960.,clamp((p.y-len*.7)/(len*1.6),0.,1.));
 float end=max(0.,(p.y-len*2.4+width)/width);
 float shape=max(length(vec2((p.x-cx)/width,end))-1.,(len*.55-p.y)/1200.);
 return vec2(shape*24.,lakeParams.w+max(0.,p.y-len*1.3)*.008);
}
#include <planet-noise>
#include <planet-material>
float elevation(vec3 d){
 vec3 w=d+.26*(vec3(noise(d*2.1,seed^123u),noise(d*2.1,seed^456u),noise(d*2.1,seed^789u))-.5);
 float c=(fbm(w,2.75,5,seed)-.467)*18000.;
 return c+clamp(c/1200.,0.,1.)*pow(1.-abs(2.*noise(d*36.,seed^77u)-1.),4.)*3600.;
}
vec3 sky(vec3 d){
 float dust=exp(-abs(dot(d,normalize(vec3(.24,.74,.57))))*10.);
 float nebula=fbm(d,11.,5,314159u);
 float st=hash(ivec3(floor(d*820.)),5813u);
 float halo=pow(max(0.,dot(d,sun)),220.);
 vec3 c=vec3(.0011,.0018,.0043)+vec3(.033,.023,.039)*dust*nebula+vec3(1.,.55,.24)*halo*.25;
 return c+pow(smoothstep(.996,1.,st),9.)*mix(vec3(.6,.8,1.),vec3(1.,.77,.57),noise(d*71.,13u));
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
  crater+=-.33*(1.-smoothstep(.18,.79,dist))+.22*exp(-pow((dist-.85)*10.,2.));
 }
 return crater;
}
vec3 moon(vec3 q){
 float m=fbm(q,4.9,5,901u);
 float crater=craterField(q);
 vec3 albedo=mix(vec3(.12,.137,.16),vec3(.52,.51,.47),smoothstep(.32,.68,m));
 return albedo*max(.18,1.+crater)*(.01+1.4*max(0.,dot(q,sun)));
}
#include <cloud-volume>
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*viewport)/viewport.y;
 vec3 d=normalize(forwardDir + (uv.x*rightDir+uv.y*upDir)*lens);
 vec3 c=sky(d);
 const vec3 moonCenter=vec3(-45.,-8.,-39.);
 vec3 fromMoon=camera-moonCenter;
 vec2 lunar=hit(fromMoon,d,.2727);
 if(lunar.x>0.)c=moon(normalize(fromMoon+lunar.x*d));
 vec2 p=hit(camera,d,1.);
 if(p.x>0.){
   vec3 q=normalize(camera+p.x*d);
   float h=elevation(q),sunlit=worldDay(q,sun);
   float grain=noise(q*650.,seed^11u);
   // Correct the intersection elevation for the lake, rather than painting
   // directly on the mean-radius sphere underneath a high inland basin.
   float inland=signedLake(q);
   if(inland<lakeParams.z*2.){
    vec2 highWater=hit(camera,d,1.+lakeParams.w/6371000.);
    if(highWater.x>0.){
     vec3 qLake=normalize(camera+highWater.x*d);
     float adjusted=signedLake(qLake);
     if(adjusted<3.){q=qLake;inland=adjusted;}
     else inland=10000.;
    }
   }
   if(lakeParams.x>0.&&inland>=-1.5&&dot(q,lakeCenter)>.99996){
    vec2 channel;
    // Initial projection may land beside the narrow channel under oblique
    // rays. Intersect the elevated plane before the final footprint check.
    float station=dot(q,lakeNorth)*6371000.;
    float level=lakeParams.w+max(0.,station-lakeParams.y*1.3)*.008;
    vec2 surface=hit(camera,d,1.+level/6371000.);
    if(surface.x>0.){
     vec3 qRiver=normalize(camera+surface.x*d);
     channel=riverProfile(qRiver);
     if(channel.x<4.){
      surface=hit(camera,d,1.+channel.y/6371000.);
      if(surface.x>0.){
       qRiver=normalize(camera+surface.x*d);
       channel=riverProfile(qRiver);
       if(channel.x<3.){q=qRiver;inland=min(inland,channel.x);}
      }
     }
    }
   }
   float wet=min(h,inland);
   vec3 water=waterAlbedo(wet);
   water=mix(water,vec3(.014,.108,.122),.45*step(inland,h)*step(250.,h));
   vec3 albedo=mix(water,landAlbedo(q,h),smoothstep(-1.5,1.5,wet));
   vec3 waterN=normalize(q+0.006*waveScale*vec3(sin(dot(q,vec3(141.,331.,198.))+seconds*.36),sin(dot(q,vec3(201.,103.,242.))-seconds*.27),sin(dot(q,vec3(307.,167.,-190.))+seconds*.49)));
   float glint=pow(max(0.,dot(reflect(-sun,waterN),-d)),115.)*(1.-smoothstep(-10.,10.,wet));
   c=albedo*(.035+1.1*sunlit*max(.20,dot(q,sun)))*mix(.82,1.18,grain)+vec3(.75,.49,.25)*glint*sunlit;
 }
 vec2 a=hit(camera,d,1.0165);
 if(a.y>0.){
   float t0=max(0.,a.x);
   float t1=p.x>0.?p.x:a.y;
   float haze=0.;vec3 scattering=vec3(0.);
   float samples=float(max(1,airSteps));
   for(int i=0;i<20;i++){
     if(i>=airSteps)break;
     vec3 q=camera+d*mix(t0,t1,(float(i)+.5)/samples);
     float rho=exp(-max(0.,length(q)-1.)*790.);
     float illumination=smoothstep(-.13,.14,dot(normalize(q),sun));
     haze+=rho;
     scattering+=rho*mix(vec3(.012,.035,.12),vec3(.11,.38,1.),illumination);
   }
   float ds=max(0.,t1-t0)/samples;
   c=c*exp(-haze*ds*27.)+scattering*ds*19.;
 }
 // Blend the analytic sky as a function of atmospheric density, not
 // terrain LOD. In particular the 4.2–16 km geometry handoff must not
 // black out or suddenly brighten the sky.
 vec3 zenith=vec3(.055,.20,.49), horizon=vec3(.22,.40,.65);
 float vertical=dot(d,normalize(camera));
 float lift=max(0.,vertical);
 float solarElev=dot(sun,normalize(camera));
 float daylight=smoothstep(-.19,.12,solarElev);
 float dusk=(1.-smoothstep(.0,.31,abs(solarElev)))*smoothstep(-.2,.03,solarElev);
 vec3 lowSky=mix(c*.055,mix(horizon,zenith,smoothstep(0.,.75,lift)),daylight);
 lowSky+=vec3(.9,.22,.036)*dusk*exp(-abs(vertical)*7.)*(.25+.75*pow(max(0.,dot(d,sun)),5.));
 lowSky+=sky(d)*(.66*(1.-daylight))+vec3(.6,.32,.11)*pow(max(0.,dot(d,sun)),28.)*daylight;
 float altitude=max(0.,length(camera)-1.)*6371000.;
 float skyDensity=exp(-altitude/mix(14000.,34000.,exp(-abs(vertical)*8.)));
 float layer=p.x>0.?groundMix*groundMix*skyDensity:skyDensity;
 c=mix(c,lowSky,layer);
 c*=max(.001,exposure);
 outColor=vec4(pow(clamp(c/(1.+c),0.,1.),vec3(1./2.2)),1.);
}
