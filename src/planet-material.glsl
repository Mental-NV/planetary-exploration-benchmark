// Build the same world ray in both passes. Interpolated triangle positions
// can differ by metres along an oblique ray through the coastal mesh.
uniform vec2 viewport;
uniform vec3 rightDir,upDir,forwardDir;
uniform float lens;
vec3 pixelRay(){
 vec2 uv=(gl_FragCoord.xy-.5*viewport)/viewport.y;
 return normalize(forwardDir+(uv.x*rightDir+uv.y*upDir)*lens);
}
float elevation(vec3 d){
 vec3 w=d+.26*(vec3(noise(d*2.1,seed^123u),noise(d*2.1,seed^456u),noise(d*2.1,seed^789u))-.5);
 float c=(fbm(w,2.75,5,seed)-.467)*18000.;
 return c+clamp(c/1200.,0.,1.)*pow(1.-abs(2.*noise(d*36.,seed^77u)-1.),4.)*3600.;
}
// Each lattice sample lies in [0,1]. Valleys and foothills can lower a
// positive base by at most (.48*740 + .47*123)/490 of its height. The
// ridge only adds height and the last grain band subtracts at most .611 m.
// Round both limits outwards so the cheaper test cannot fill an inlet.
float bedFloor(float base,float beach){
 return base-.85*max(0.,base)+beach-.62;
}
float lowlandElevation(vec3 d,float base,float beach){
 float hills=0.;
 if(base>0.){
  float ridge=1.-abs(2.*noise(d*327.,seed^685u)-1.);
  float valleys=fbm(d,720.,5,seed^468u)-.48;
  float foothills=fbm(d,3900.,5,seed^572u)-.47;
  hills=min(base/490.,1.)*(ridge*ridge*ridge*440.+valleys*740.+foothills*123.);
 }
 return base+hills
  +beach+(fbm(d,290000.,4,seed^201u)-.47)*1.3;
}
float lowlandElevation(vec3 d,float base){
 return lowlandElevation(d,base,(fbm(d,8400.,5,seed^317u)-.48)*55.);
}
float shoreline(vec3 d,float base,vec3 network){
 if(base< -30.||base>200.)return min(base,network.x);
 float beach=(fbm(d,8400.,5,seed^317u)-.48)*55.;
 if(network.x<=bedFloor(base,beach))return network.x;
 return min(lowlandElevation(d,base,beach),network.x);
}
#include <drainage>
float surfaceHeat(vec3 normal,float altitude){
 return clamp(1.05-abs(normal.y)*.92-max(0.,altitude)*.000105,0.,1.);
}
// Use the same valley and cirque as inland-water.js for orbital snow cover.
float headwaterRelief(vec3 d,float base,float ice){
 if(base<=200.)return base;
 for(int i=0;i<2;i++){
  Basin b=basins[i];
  if(b.lake.x<=0.||dot(d,b.center)<.99988)continue;
  float glaciation=b.glacier.x;
  float y=dot(d,b.north)*6371000.,len=b.lake.y;
  if(glaciation<=0.||y<len*.55)return base;
  float x=dot(d,b.east)*6371000.,head=2.4*len;
  float axis=.48*b.lake.x+680.*sin((y-len*.55)/2700.);
  float bend=noise(d*680.,seed^561u)-.5;
  float r=length(vec2((x-axis+1500.*bend)/7100.,max(0.,y-head+1600.)/7900.));
  if(r>=3.6)return base;
  float strength=glaciation*smoothstep(200.,470.,base)*smoothstep(.55,1.75,y/len)*(1.-smoothstep(1.24,3.6,r));
  float ridge=1.-abs(2.*noise(d*1520.,seed^841u)-1.);
  float spur=1.-abs(2.*noise(d*4980.,seed^467u)-1.);
  float wall=smoothstep(.32,1.10,r);
  float crags=noise(d*14700.,seed^477u)-.5;
  float rock=1300.+1590.*ridge*ridge*ridge+475.*spur*spur+490.*bend+270.*crags;
  float stage=b.lake.w+max(0.,y-1.3*len)*.008;
  float valley=stage+58.+.22*abs(base-stage)+430.*smoothstep(-1600.,5700.,y-head);
  return mix(base,valley+wall*rock,strength)+ice*smoothstep(200.,470.,base)*(82.+38.*crags+18.*spur);
 }
 return base;
}
float ridgeMoisture(vec3 normal,float h){
 if(h<=1200.)return 0.;
 vec3 p=normal*36.,offset=vec3(.063,0.,-.087);
 float lee=pow(1.-abs(2.*noise(p-offset,seed^77u)-1.),4.);
 float upstream=pow(1.-abs(2.*noise(p+offset,seed^77u)-1.),4.);
 return .22*clamp((h-1200.)/1000.,0.,1.)*(lee-upstream);
}
// Match the dryTerrain contour in world.js. Both renderers use it to
// separate the sand floor, eroded apron and plateau.
vec3 canyonProfile(vec3 d){
 float bend=noise(d*1730.,seed^2117u)-.5;
 float contour=noise(d*630.,seed^2119u)-.48;
 float crags=noise(d*9210.,seed^2129u)-.5;
 float spur=noise(d*3380.,seed^2141u)-.5;
 float joints=noise(d*24700.,seed^2143u)-.5;
 float r=abs(2.*contour+.28*bend+.153*spur+.109*crags+.038*joints);
 float cliff=.61*smoothstep(.29,.328,r)+.39*smoothstep(.354,.399,r);
 float terrace=(478.+240.*bend+74.*crags+116.*spur)*(.18*smoothstep(.15,.34,r)+.82*cliff-.66);
 return vec3(r,terrace,crags);
}
vec3 landAlbedo(vec3 normal,float h,float bank,float ice,out vec4 cover){
 ice*=clamp((h-200.)/270.,0.,1.);
 float t=surfaceHeat(normal,h);
 float exposure= ridgeMoisture(normal,h);
 float wet=fbm(normal,7.7,5,seed^753u)+bank+exposure;
 float coast=(1.-smoothstep(24.,94.,h))*smoothstep(.15,.43,t);
 float desert=smoothstep(.57,.74,t)*(1.-smoothstep(.33,.43,wet));
 float forest=smoothstep(.41,.54,wet)*smoothstep(.25,.42,t);
 float woodland=smoothstep(.45,.49,wet)*smoothstep(.25,.34,t)
          *smoothstep(44.,78.,h)*(1.-smoothstep(2540.,2780.,h))*(1.-ice);
 float tropical=forest*smoothstep(.68,.81,t)*smoothstep(.47,.59,wet);
 float alpine=smoothstep(2300.,3800.,h);
 float tundra=(1.-smoothstep(.22,.31,t))*smoothstep(.1,.18,t);
 float snow=1.-smoothstep(.12,.20,t-.25*exposure);
 cover=vec4(woodland,snow,ice,desert);
 vec3 c=mix(vec3(.107,.20,.067),vec3(.039,.124,.050),forest);
 c=mix(c,vec3(.026,.109,.043),tropical);
 c=mix(c,vec3(.30,.193,.105),desert);
 c=mix(c,vec3(.193,.155,.132),alpine);
 c=mix(c,vec3(.21,.247,.155),tundra);
 c=mix(c,vec3(.62,.73,.77),snow);
 c=mix(c,vec3(.18,.44,.55),ice);
 return mix(mix(c,vec3(.33,.264,.141),coast),vec3(.16,.106,.052),bank*2.);
}
uniform float treeDensity;
// Follow the same stand and occupancy probabilities as plantForCell.
// Each cohort fills in as its mesh fades. Average away subpixel stands.
float canopyCover(vec3 radial,float woodland,float line,float distanceM,float pixel){
 float mask=treeDensity*woodland*smoothstep(1.,3.,line);
 if(mask<=0.||distanceM<220.)return 0.;
 float gain=1.-smoothstep(25.,120.,pixel);
 float cluster=gain>0.?mix(.5,noise(radial*(6371000./152.),seed^0xb731u),gain):.5;
 float young=clamp((cluster-.22)*2.1,0.,.91)*smoothstep(220.,355.,distanceM);
 float mature=(.22+.46*cluster)*smoothstep(890.,1410.,distanceM);
 return mask*(.79*young+.25*mature);
}
vec3 canopyAlbedo(vec3 base,float cover,float heat){
 vec3 crowns=mix(vec3(.010,.044,.023),vec3(.023,.081,.017),smoothstep(.33,.75,heat));
 return mix(base,crowns,cover);
}
#include <water-material>
float worldDay(vec3 q,vec3 sun){
 return smoothstep(-.13,.14,dot(q,sun));
}
