// Shared single-scattering approximation. Positions are in planet radii;
// optical coefficients below are per kilometre. Ozone and multiple scattering
// are deliberately omitted; the soft terminator includes a little ambient fill.
float airHeight(vec3 p){return max(0.,(length(p)-1.)*6371.);}
vec2 airDensity(float h){return exp(-h/vec2(8.,1.35));}
vec2 airSpan(vec3 p,vec3 ray){
 float b=dot(p,ray),c=dot(p,p)-1.0157*1.0157;
 float disc=b*b-c;
 if(disc<=0.)return vec2(-1.);
 float q=sqrt(disc);
 return vec2(-b-q,-b+q);
}
vec3 atmosphericLight(vec3 behind,vec3 p,vec3 ray,float surface,vec3 star,int steps){
 vec2 span=airSpan(p,ray);
 float start=max(0.,span.x),end=surface>0.?min(span.y,surface):span.y;
 if(end<=start)return behind;
 const vec3 rayleigh=vec3(.0058,.0135,.0331);
 const vec3 aerosol=vec3(.0046,.0046,.0046);
 float mu=clamp(dot(ray,star),-1.,1.);
 float pr=.0596831*(1.+mu*mu);
 const float g=.76;
 float pm=.0795775*(1.-g*g)*pow(max(.04,1.+g*g-2.*g*mu),-1.5);
 float h0=airHeight(p+ray*start),h1=airHeight(p+ray*end);
 vec2 viewColumn=vec2(0.);
 vec3 inscatter=vec3(0.);
 float count=float(max(steps,1));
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
  float up=max(0.,solar);
  // Limit plane-parallel air mass at the horizon using spherical curvature.
  vec2 airMass=.5*(up+sqrt(up*up+vec2(.00251,.000424)));
  vec2 lightColumn=vec2(8.,1.35)*density/airMass;
  vec2 mid=viewColumn+cell*.5;
  vec3 viewT=exp(-rayleigh*mid.x-aerosol*1.19*mid.y);
  vec3 lightT=exp(-rayleigh*lightColumn.x-aerosol*1.19*lightColumn.y);
  inscatter+=viewT*(rayleigh*pr*cell.x+aerosol*pm*cell.y)*(lightT*lit*13.+vec3(.026,.036,.058)*smoothstep(-.24,.005,solar));
  viewColumn+=cell;
 }
 vec3 trans=exp(-rayleigh*viewColumn.x-aerosol*1.19*viewColumn.y);
 return behind*trans+inscatter;
}
