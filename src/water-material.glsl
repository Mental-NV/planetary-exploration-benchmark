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
