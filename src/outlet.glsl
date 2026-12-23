// Resolve the close estuary in metres. Only the integer noise cell
// identifiers are planet-sized. Recover the phase from the eye offset.
uniform vec4 shoreStation,shoreGradient,shorePhase[19];
uniform ivec3 shoreCells[19];
uniform vec3 shoreEast,shoreNorth;
float shoreBand(vec3 v,int first,int count,uint salt){
 float sum=0.,gain=.5;
 for(int i=first;i<first+count;i++){
  vec4 p=shorePhase[i];
  sum+=gain*latticeNoise(p.xyz+v*p.w,shoreCells[i],salt);
  gain*=.5;
 }
 return sum;
}
float surfaceDepth(float h,float cosine){
 float disc=cosine*cosine-2.*h*(1.-cosine*cosine)/6371000.;
 return 2.*h/(cosine+sqrt(max(0.,disc)));
}
float outletLine(vec3 ray,float level){
 vec3 radial=normalize(worldCamera);
 float cosine=max(.001,-dot(radial,ray));
 // Solve the sea intersection without subtracting two Earth radii.
 float eye=swellInfo.x;
 float depth=surfaceDepth(eye,cosine);
 vec3 v=radial*eye+ray*depth;
 vec3 d=radial+v/6371000.;
 float c=shoreGradient.w+dot(shoreGradient.xyz,v);
 float base=c+clamp(c/1200.,0.,1.)*pow(1.-abs(2.*noise(d*36.,seed^77u)-1.),4.)*3600.;
 // The trunk has reached its full width here. Project onto its
 // elevated surface separately from the adjacent open sea.
 float t=surfaceDepth(eye-level,cosine);
 vec2 p=(shoreStation.xy+t*vec2(dot(ray,shoreEast),dot(ray,shoreNorth)))*(1.-level/6371000.);
 float cx=1650.*sin(p.y/5200.)+740.*sin(p.y/2100.);
 float channel=24.*(abs(p.x-cx)/shoreStation.z-1.);
 float bed=base;
 if(base>=-30.&&base<=200.){
  float beach=(shoreBand(v,10,5,317u)-.48)*55.;
  if(channel<=bedFloor(base,beach))return channel;
  float hills=0.;
  if(base>0.){
   float ridge=1.-abs(2.*noise(d*327.,seed^685u)-1.);
   float valleys=shoreBand(v,0,5,468u)-.48;
   float foothills=shoreBand(v,5,5,572u)-.47;
   hills=(base/490.)*(ridge*ridge*ridge*440.+valleys*740.+foothills*123.);
  }
  bed+=hills+beach+(shoreBand(v,15,4,201u)-.47)*1.3;
 }
 return min(bed,channel);
}
