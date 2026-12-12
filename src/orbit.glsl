#version 300 es
precision highp float;
precision highp int;
out vec4 outColor;
uniform vec2 viewport;
uniform vec3 camera, rightDir, upDir, forwardDir;
uniform uint seed;
uniform int cloudSteps, airSteps;
uniform float lens, groundMix,seconds,weather;
uniform vec3 sun;
float hash(ivec3 p,uint s){
 uint h=uint(p.x)*0x8da6b343u^uint(p.y)*0xd8163841u^uint(p.z)*0xcb1ab31fu^s;
 h=(h^(h>>16u))*0x7feb352du;h=(h^(h>>15u))*0x846ca68bu;
 return float((h^(h>>16u))>>8u)/16777216.;
}
float noise(vec3 p,uint s){
 ivec3 i=ivec3(floor(p));vec3 t=fract(p);t=t*t*(3.-2.*t);
 return mix(mix(mix(hash(i,s),hash(i+ivec3(1,0,0),s),t.x),
 mix(hash(i+ivec3(0,1,0),s),hash(i+ivec3(1,1,0),s),t.x),t.y),
 mix(mix(hash(i+ivec3(0,0,1),s),hash(i+ivec3(1,0,1),s),t.x),
 mix(hash(i+ivec3(0,1,1),s),hash(i+ivec3(1,1,1),s),t.x),t.y),t.z);
}
float fbm(vec3 d,float f,int n,uint s){
 float a=.5,h=0.;for(int i=0;i<7;i++){if(i>=n)break;h+=a*noise(d*f,s);f*=2.035;a*=.5;}return h;
}
float elevation(vec3 d){
 vec3 w=d+.26*(vec3(noise(d*2.1,seed^123u),noise(d*2.1,seed^456u),noise(d*2.1,seed^789u))-.5);
 float c=(fbm(w,2.75,5,seed)-.467)*18000.;
 return c+clamp(c/1200.,0.,1.)*pow(1.-abs(2.*noise(d*36.,seed^77u)-1.),4.)*3600.;
}
vec2 hit(vec3 o,vec3 d,float r){
 float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;
 if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);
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
float cloudDensity(vec3 p){
 float altitude=(length(p)-1.)*6371000.;
 float shape=smoothstep(1500.,2400.,altitude)*(1.-smoothstep(5300.,7200.,altitude));
 vec3 wind=vec3(.21,0.,-.29)*seconds*.000004;
 vec3 q=p+wind;
 float cover=fbm(normalize(q),13.,3,seed^97u)+.09*(noise(q*180.,seed^18u)-.5);
 float lobes=noise(q*1350.,seed^519u)*.67+noise(q*3800.,seed^770u)*.33;
 return shape*smoothstep(.43-.26*weather,.62-.26*weather,cover*.8+lobes*.2)*weather*2.7;
}
vec3 skyClouds(vec3 color,vec3 ray,float surface){
 if(weather<.015) return color;
 const float inner=1.0002354,outer=1.0011301;
 vec2 a=hit(camera,ray,outer),b=hit(camera,ray,inner);
 if(a.y<=0.)return color;
 float start=max(a.x,0.),end=a.y;
 if(length(camera)<inner)start=max(start,b.y);
 else if(b.x>start)end=min(end,b.x);
 if(surface>0.)end=min(end,surface);
 if(end<=start)return color;
 float steps=float(max(1,cloudSteps));
 float ds=(end-start)/steps;
 float trans=1.;
 vec3 lit=vec3(0.);
 float scatter=.38+.62*pow(max(0.,dot(ray,sun)),6.);
 for(int i=0;i<20;i++){
  if(i>=cloudSteps)break;
  vec3 p=camera+ray*(start+(float(i)+.5)*ds);
  float den=cloudDensity(p);
  if(den>.005){
   float cn=cloudDensity(p+sun*.00024);
   float illum=smoothstep(-.16,.16,dot(normalize(p),sun));
   float shadow=exp(-cn*.58);
   float opacity=1.-exp(-den*ds*1350.);
   vec3 tint=mix(vec3(.021,.036,.066),vec3(.91,.97,1.04)*(.54+scatter*shadow*.68),illum);
   lit+=trans*opacity*tint;
   trans*=1.-opacity;
  }
  if(trans<.02)break;
 }
 return lit+trans*color;
}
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
   float h=elevation(q),wet=fbm(q,7.7,5,seed^753u),sunlit=smoothstep(-.10,.13,dot(q,sun));
   float grain=noise(q*650.,seed^11u);
   vec3 sea=mix(vec3(.006,.026,.067),vec3(.011,.19,.228),exp(-max(0.,-h)/630.));
   float dry=smoothstep(.39,.55,wet);
   vec3 ground=mix(vec3(.29,.187,.093),vec3(.036,.16,.069),dry);
   ground=mix(ground,vec3(.21,.185,.16),smoothstep(2600.,4800.,h));
   ground=mix(ground,vec3(.62,.73,.77),max(smoothstep(.79,.94,abs(q.y)),smoothstep(4150.,5800.,h)));
   vec3 albedo=mix(sea,ground,smoothstep(-20.,55.,h));
   vec3 waterN=normalize(q+0.006*vec3(sin(dot(q,vec3(141.,331.,198.))+seconds*.36),sin(dot(q,vec3(201.,103.,242.))-seconds*.27),sin(dot(q,vec3(307.,167.,-190.))+seconds*.49)));
   float glint=pow(max(0.,dot(reflect(-sun,waterN),-d)),115.)*(1.-smoothstep(-10.,10.,h));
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
 // At low altitude the mesh provides the surface; the analytic pass
 // becomes a horizon glow behind it rather than an intersecting sphere.
 vec3 zenith=vec3(.055,.20,.49), horizon=vec3(.22,.40,.65);
 float lift=max(0.,dot(d,normalize(camera)));
 float solarElev=dot(sun,normalize(camera));
 float daylight=smoothstep(-.19,.12,solarElev);
 float dusk=(1.-smoothstep(.0,.31,abs(solarElev)))*smoothstep(-.2,.03,solarElev);
 vec3 lowSky=mix(c*.055,mix(horizon,zenith,smoothstep(0.,.75,lift)),daylight);
 lowSky+=vec3(.9,.22,.036)*dusk*exp(-abs(dot(d,normalize(camera)))*7.)*(.25+.75*pow(max(0.,dot(d,sun)),5.));
 lowSky+=sky(d)*(.66*(1.-daylight))+vec3(.6,.32,.11)*pow(max(0.,dot(d,sun)),28.)*daylight;
 c=mix(c,lowSky,groundMix*groundMix);
 c=skyClouds(c,d,p.x);
 outColor=vec4(pow(clamp(c/(1.+c),0.,1.),vec3(1./2.2)),1.);
}
