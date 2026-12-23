// Shared single-scattering approximation. Positions are in planet radii;
// optical coefficients below are per kilometre. Approximate the broader
// ozone absorption band with two concentric layers around 25 km.
float airHeight(vec3 p){return max(0.,(length(p)-1.)*6371.);}
vec2 airDensity(float h){return exp(-h/vec2(8.,1.35));}
vec4 ozoneChords(float radialKm,float alongKm){
 const vec4 layers=vec4(10.,40.,18.,32.);
 return sqrt(max(vec4(0.),alongKm*alongKm+(layers-radialKm)*(12742.+layers+radialKm)));
}
float ozonePath(vec4 halfChord,float alongKm){
 // Chord lengths ahead of the point inside four spheres. Subtract
 // adjacent pairs so grazing rays include the inbound and outbound legs.
 vec4 forward=halfChord-clamp(vec4(alongKm),-halfChord,halfChord);
 return max(0.,dot(forward.yw-forward.xz,vec2(.24,.76)));
}
vec2 airSpan(vec3 p,vec3 ray){
 float b=dot(p,ray),c=dot(p,p)-1.0157*1.0157;
 float disc=b*b-c;
 if(disc<=0.)return vec2(-1.);
 float q=sqrt(disc);
 return vec2(-b-q,-b+q);
}
vec3 airScatter(vec3 p,vec3 ray,float surface,vec3 star,int steps,out vec3 trans){
 vec2 span=airSpan(p,ray);
 float start=max(0.,span.x),end=surface>0.?min(span.y,surface):span.y;
 trans=vec3(1.);
 if(end<=start)return vec3(0.);
 const vec3 rayleigh=vec3(.0058,.0135,.0331);
 const vec3 aerosol=vec3(.0046,.0046,.0046);
 const vec3 ozone=vec3(.00072,.00196,.000085);
 float mu=clamp(dot(ray,star),-1.,1.);
 float pr=.0596831*(1.+mu*mu);
 const float g=.76;
 float pm=.0795775*(1.-g*g)*pow(max(.04,1.+g*g-2.*g*mu),-1.5);
 float h0=airHeight(p+ray*start),h1=airHeight(p+ray*end);
 float along=dot(p,ray);
 vec4 chords=ozoneChords(h0,(along+start)*6371.);
 float ozoneStart=ozonePath(chords,(along+start)*6371.);
 float column=max(0.,ozoneStart-ozonePath(chords,(along+end)*6371.));
 vec2 viewColumn=vec2(0.);
 vec3 inscatter=vec3(0.);
 float count=float(max(steps,1));
 // Match the source intensity on steep downward rays to the diffuse
 // surface lighting (1.1 times pi). Keep the brighter sky and limb.
 // Weight by incidence at the receiver so moving up the same ray
 // changes only the integrated path through the air.
 float incident=13.;
 if(surface>0.){
  float inward=-dot(normalize(p+surface*ray),ray);
  incident=mix(13.,3.456,smoothstep(.05,.62,inward));
 }
 for(int i=0;i<20;i++){
  if(i>=steps)break;
  vec2 u=(float(i)+vec2(0.,1.))/count;
  // Concentrate samples towards a low altitude endpoint on radial rays.
  if(h1+9.<h0)u=1.-(1.-u)*(1.-u);
  else if(h0+9.<h1)u=u*u;
  vec2 interval=mix(vec2(start),vec2(end),u);
  float dt=(interval.y-interval.x)*6371.;
  vec3 q=p+ray*(interval.x+interval.y)*.5;
  float h=airHeight(q),solar=dot(normalize(q),star);
  vec2 density=airDensity(h),cell=dt*density;
  float horizon=sqrt(max(0.,1.-1./max(1.,dot(q,q))));
  float lit=smoothstep(-.012,.025,solar+horizon);
  // When the sun is below the local horizontal the ray first dips
  // into denser air. Count both sides of the tangent point.
  const vec2 curvature=vec2(.00251,.000424);
  vec2 airMass=.5*(abs(solar)+sqrt(solar*solar+curvature));
  vec2 lightColumn=vec2(8.,1.35)*density/airMass;
  if(solar<0.){
   float tangent=h-(6371.+h)*solar*solar/(1.+sqrt(max(0.,1.-solar*solar)));
   lightColumn=4.*vec2(8.,1.35)*airDensity(max(0.,tangent))/sqrt(curvature)-lightColumn;
  }
  float viewOzone=column>0.?max(0.,ozoneStart-ozonePath(chords,dot(q,ray)*6371.)):0.;
  float towardSun=dot(q,star)*6371.;
  float sunOzone=ozonePath(ozoneChords(h,towardSun),towardSun);
  vec2 mid=viewColumn+cell*.5;
  vec3 viewT=exp(-rayleigh*mid.x-aerosol*1.19*mid.y-ozone*viewOzone);
  vec3 lightT=exp(-rayleigh*lightColumn.x-aerosol*1.19*lightColumn.y-ozone*sunOzone);
  vec3 diffuse=mix(vec3(.09,.20,.52),vec3(.026,.036,.058),smoothstep(.0,.21,solar))*smoothstep(-.24,-.035,solar);
  inscatter+=viewT*(rayleigh*pr*cell.x+aerosol*pm*cell.y)*(lightT*lit*incident+diffuse);
  viewColumn+=cell;
 }
 trans=exp(-rayleigh*viewColumn.x-aerosol*1.19*viewColumn.y-ozone*column);
 return inscatter;
}
vec3 atmosphericLight(vec3 behind,vec3 p,vec3 ray,float surface,vec3 star,int steps){
 vec3 trans;
 vec3 inscatter=airScatter(p,ray,surface,star,steps,trans);
 return behind*trans+inscatter;
}
