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
