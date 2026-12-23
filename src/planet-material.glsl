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
// Same orthographic stations, branching channel and spill elevations as
// inland-water.js. Return signed bed, surface elevation and bank moisture.
struct Basin {vec3 center,east,north,glacier;vec4 lake,widths;float stages[9],tangents[9],forkSide;};
uniform Basin basins[2];
float glacierAxis(Basin b,float s){
 return mix(b.glacier.z,.48*b.lake.x,smoothstep(0.,4900.,s))+225.*sin(s/790.);
}
float inletAxis(Basin b,float y,float s,float beyond){
 float axis=b.lake.x*.48+1550.*sin((y-b.lake.y*.55)/2700.)+660.*sin(y/1450.);
 if(s<=-2350.)return axis;
 float bend=(145.*sin(s/387.)+45.*sin(s/137.))*(1.-smoothstep(-600.,0.,beyond));
 return mix(axis,glacierAxis(b,s)+bend,smoothstep(-2350.,0.,s));
}
float glacierCover(Basin b,float x,float s){
 float toe=b.glacier.y;
 if(s<=toe||s>=7500.)return 0.;
 float axis=glacierAxis(b,s);
 float across=(x-axis)/(720.+1780.*smoothstep(0.,5400.,s));
 float lobes=noise(vec3(x/420.,s/470.,11.),seed^1710u)-.5;
 float edge=length(vec2(across,max(0.,1.-(s-toe)/810.)))+.085*sin(5.2*across+s/220.)+.28*lobes;
 return b.glacier.x*(1.-smoothstep(.64,1.,edge))*smoothstep(0.,200.,s-toe)*(1.-smoothstep(5400.,7500.,s));
}
// Deposits describe bend side (+ inner, - outer), channel influence and
// the mixing plume. These material weights never change the shoreline.
vec3 drainage(vec3 d,out vec4 current,out vec4 ice,out vec3 deposits){
 current=vec4(0.);
 ice=vec4(0.);
 deposits=vec3(0.);
 for(int i=0;i<2;i++){
  Basin b=basins[i];
  if(b.lake.x<=0.||dot(d,b.center)<.99988)continue;
  vec2 p=vec2(dot(d,b.east),dot(d,b.north))*6371000.;
  vec2 q=p/b.lake.xy;
  float shape=length(q+vec2(.14*sin(2.6*q.y),.12*sin(3.2*q.x)))+.052*sin(q.x*5.3+q.y*3.7)+.035*sin(q.y*6.7-q.x*3.7)-1.;
  float y=p.y,len=b.lake.y,mouth=b.widths.w;
  float s=y-2.4*len,toe=b.glacier.x*b.glacier.y,beyond=s-toe;
  if(b.glacier.x>0.)ice=vec4(b.center,glacierCover(b,p.x,s));
  float t=8.*clamp((y-mouth)/(-1.3*len-mouth),0.,1.);
  int j=min(7,int(t));
  float rise=clamp(s,0.,toe);
  float u=t-float(j),a=b.tangents[j],c=b.tangents[j+1],dz=b.stages[j+1]-b.stages[j];
  float level=b.stages[j]+u*(a+u*(3.*dz-2.*a-c+u*(a+c-2.*dz)))+max(0.,y-1.3*len)*.008+.00004*rise*rise;
  float river=10000.;
  if(y>=mouth-12000.&&beyond<=1200.&&abs(y)>=len*.45){
   float cx=y<0.?1650.*sin(y/5200.)+740.*sin(y/2100.):inletAxis(b,y,s,beyond);
   float valley=y<0.?mix(b.widths.x,b.widths.z,smoothstep(39000.,45000.,-y)):mix(1380.,960.,clamp((y-len*.7)/(len*1.6),0.,1.));
   float width=valley;
   if(y>1.85*len)width=mix(valley,94.+24.*sin(y/544.)+13.*sin(y/183.),smoothstep(1.85,2.4,y/len));
   float tip=max(0.,beyond+width)+max(0.,beyond)*max(0.,beyond)/1200.;
   river=max((length(vec2(p.x-cx,tip))-width)/valley,(len*.55-abs(y))/1200.);
   // Follow the derivative of the same centerline toward decreasing y.
   float slope=y<0.?1650./5200.*cos(y/5200.)+740./2100.*cos(y/2100.):
    1550./2700.*cos((y-len*.55)/2700.)+660./1450.*cos(y/1450.);
   float axis=cx;
   float curvature=y<0.?-1650./27040000.*sin(y/5200.)-740./4410000.*sin(y/2100.):
    -1550./7290000.*sin((y-len*.55)/2700.)-660./2102500.*sin(y/1450.);
   if(y>=-42000.&&y< -22000.){
    float dist=y+42000.;
    float fork=cx+b.forkSide*(.78*dist+460.*sin(dist/1800.));
    float branch=length(vec2(p.x-fork,max(0.,y+24000.)))/b.widths.y-1.;
    float forkWeight=smoothstep(0.,850.,dist)*smoothstep(-.15,.15,river-branch);
    slope+=forkWeight*b.forkSide*(.78+460./1800.*cos(dist/1800.));
    curvature-=forkWeight*b.forkSide*460./3240000.*sin(dist/1800.);
    axis=mix(cx,fork,forkWeight);
    river=min(river,branch);
   }
   if(river<.45){
    // Signed curvature of x(y) times lateral distance. Retire this
    // approximation as the inlet axis merges into the glacier.
    float metric=1.+slope*slope;
    deposits.x=clamp(6.*(p.x-axis)*curvature/(metric*metric),-1.,1.)*(1.-smoothstep(-3200.,-2350.,s));
    deposits.y=smoothstep(-.22,.02,shape)*(1.-smoothstep(.20,.45,river))*smoothstep(-1800.,100.,y-mouth);
   }
   if(abs(y-mouth)<8000.){
    // Continue the mouth tangent a short way offshore. Spread and
    // dilute sediment as the jet loses confinement.
    float outflow=max(0.,mouth-y);
    float exitX=1650.*sin(mouth/5200.)+740.*sin(mouth/2100.);
    float exitSlope=1650./5200.*cos(mouth/5200.)+740./2100.*cos(mouth/2100.);
    float plumeX=outflow>0.?exitX-exitSlope*outflow/(1.+outflow/3200.):cx;
    float lateral=abs(p.x-plumeX)/(width+.36*outflow);
    deposits.z=(1.-smoothstep(.4,1.08,lateral))*(1.-smoothstep(0.,8000.,abs(y-mouth)));
   }
   if(river<.12){
    if(s> -2350.)slope=(inletAxis(b,y+2.,s+2.,beyond+2.)-inletAxis(b,y-2.,s-2.,beyond-2.))*.25;
    // Sample the grade between stage midpoints to avoid seams at stations.
    float reachLength=(-1.3*len-mouth)/8.;
    float station=clamp(t-.5,0.,7.);
    int k=min(6,int(station));
    float grade=mix(b.stages[k+1]-b.stages[k],b.stages[k+2]-b.stages[k+1],station-float(k))/reachLength;
    grade*=smoothstep(-600.,600.,-y-1.3*len);
    grade+=.008*smoothstep(-600.,600.,y-1.3*len)+.00008*rise;
    float speed=(.64+1.82*smoothstep(0.,.04,grade))*mix(.48,1.,smoothstep(0.,.6,-river));
    // Let the channel reach into the lake and lose coherence in the surf.
    float reach=smoothstep(-.28,-.04,shape)*(1.-smoothstep(-.04,.12,river));
    reach*=smoothstep(mouth-1900.,mouth+500.,y);
    current=vec4(-normalize(b.north+slope*b.east)*speed,reach);
   }
  }
  float wet=.16*(1.-smoothstep(0.,2.5,min(7.*shape,river)));
  return vec3(min(shape*b.lake.z,river*24.),level,wet);
 }
 return vec3(10000.,0.,0.);
}
// Match orbitalPick on both sides of a raised shoreline. Start at the
// mean-radius hit, then converge on the channel or lake elevation.
vec3 projectedWater(vec3 eye,vec3 ray,float rayT,out vec3 q,out vec4 glacier,out vec3 deposits,out vec4 current){
 q=normalize(eye+rayT*ray);
 vec3 network=drainage(q,current,glacier,deposits);
 float level=0.;
 // At a shallow angle the mean-radius hit can be past the end of a
 // tributary. Match orbitalPick's trial at the full regional level.
 if(network.x>0.&&network.y>0.){
  float trial=network.y;
  for(int i=0;i<8;i++){
   float t=hit(eye,ray,1.+trial/6371000.).x;
   if(t<=0.)break;
   vec3 point=normalize(eye+t*ray),sediment;
   vec4 ice,flow;
   vec3 at=drainage(point,flow,ice,sediment);
   // Let the normal shoreline solve finish a wet estimate within 2 m.
   // An earlier handoff can overshoot the far bank on the next step.
   if(at.x<=0.&&at.y>0.&&abs(at.y-trial)<2.){
    q=point;network=at;current=flow;glacier=ice;deposits=sediment;level=trial;break;
   }
   if(at.y<=0.||abs(at.y-trial)<.1)break;
   trial=at.y;
  }
 }
 for(int i=0;i<12;i++){
  float next=network.y*(1.-smoothstep(0.,60.,network.x));
  if(abs(next-level)<.1)break;
  level=next;
  float t=hit(eye,ray,1.+level/6371000.).x;
  if(t<=0.)break;
  q=normalize(eye+t*ray);
  network=drainage(q,current,glacier,deposits);
 }
 return network;
}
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
// Direct glint fades as the solar disc crosses the horizon. Diffuse
// skylight persists well after the disc is no longer visible.
vec3 waterSun(float elevation){
 return smoothstep(-.00465,.00465,elevation)*mix(vec3(.82,.39,.16),vec3(1.),smoothstep(0.,.25,elevation));
}
// Ease into ocean water over the last reach, confined to the wet channel.
float freshwaterWeight(vec3 network){
 return smoothstep(0.,24.,network.y)*(1.-smoothstep(0.,5.,network.x));
}
// Depth approximates the available fetch near the edge of a lake.
// Sheltered margins retain a little capillary motion even in still air.
float waveExposure(vec3 network){
 float fetch=smoothstep(1.,28.,-network.x)*smoothstep(0.,1.6,windScale);
 return mix(1.,.07+.82*fetch,freshwaterWeight(network));
}
// Beyond the range of individual waves, both passes see the same broad
// distribution of reflecting slopes. Still water retains a narrow disc.
vec3 distantGlint(vec3 radial,vec3 ray,float distanceM,float waves){
 float elevation=dot(radial,sun);
 if(elevation<=-.00465)return vec3(0.);
 vec3 tilt=vec3(sin(dot(radial,vec3(141.,331.,198.))+seconds*.36),
                sin(dot(radial,vec3(201.,103.,242.))-seconds*.27),
                sin(dot(radial,vec3(307.,167.,-190.))+seconds*.49));
 float footprint=distanceM*lens/(viewport.y*max(.01,-dot(radial,ray)));
 vec3 normal=normalize(radial+.006*waves*tilt*(1.-smoothstep(6000.,22000.,footprint)));
 float cosine=clamp(dot(reflect(-sun,normal),-ray),0.,1.);
 float rough=smoothstep(0.,.5,waves);
 vec3 disc=vec3(3.1,2.1,1.23)*pow(cosine,32000.);
 vec3 glitter=vec3(.75,.49,.25)*pow(cosine,115.);
 // At low sun, small facet tilts stretch the path of reflected light
 // toward the eye. Use the same half-vector response as the near waves.
 float grazing=1.-smoothstep(.06,.48,elevation);
 if(grazing>0.&&rough>0.){
  vec3 bisector=sun-ray;
  float facing=dot(normal,bisector)*inversesqrt(max(1.e-10,dot(bisector,bisector)));
  vec3 streak=vec3(2.6,1.76,1.03)*pow(clamp(facing,0.,1.),96.);
  glitter=mix(glitter,streak,grazing);
 }
 // Vary the unresolved slope density in broad patches of wind. Filter
 // by the projected footprint, including foreshortening at the horizon.
 if(glitter.r>.001&&rough>0.){
  if(footprint<540.)glitter*=1.+(noise(radial*8848.,seed^3583u)-.5)*.8*(1.-smoothstep(144.,540.,footprint));
  if(footprint<72.)glitter*=1.+(noise(radial*66365.,seed^3587u)-.5)*1.3*(1.-smoothstep(19.,72.,footprint));
 }
 return mix(disc,glitter,rough)*waterSun(elevation);
}
vec3 waterAlbedo(float line,vec3 network,vec3 deposits,vec3 radial){
 float depth=max(0.,-line);
 vec3 sea=mix(vec3(.009,.031,.074),vec3(.021,.205,.251),exp(-depth/570.));
 float fresh=freshwaterWeight(network);
 // In lake water the bed stops contributing within the first few metres.
 vec3 lake=mix(vec3(.010,.068,.106),vec3(.043,.205,.192),exp(-depth*.23));
 sea=mix(sea,lake,fresh);
 if(deposits.y+deposits.z>0.){
  float shoal=noise(radial*15900.,seed^2981u)-.5;
  float bar=smoothstep(-.65,.90,deposits.x+.58*shoal);
  vec3 deep=vec3(.010,.084,.093);
  vec3 shallow=mix(vec3(.038,.121,.113),vec3(.214,.196,.111),bar);
  float shelf=exp(-depth/mix(1.2,6.1,bar));
  sea=mix(sea,mix(deep,shallow,shelf),deposits.y);
  float silt=deposits.z*(.62+.23*shoal);
  sea=mix(sea,vec3(.124,.141,.073),silt);
 }
 return sea;
}
float worldDay(vec3 q,vec3 sun){
 return smoothstep(-.13,.14,dot(q,sun));
}
