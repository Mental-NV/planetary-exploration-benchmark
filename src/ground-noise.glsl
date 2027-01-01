// Carry the remainder for cells such as 24 m grass patches that do not
// divide the 8192 m block exactly.
float terrainNoise(vec3 meters,float cell,uint salt){
 int cells=int(8192./cell);
 vec3 p=(meters+vec3(detailBlock)*(8192.-cell*float(cells)))/cell;
 return latticeNoise(p,detailBlock*cells,salt);
}
// Fine soil bands divide each metre into a whole number of cells.
float soilBand(vec3 p,float pixel,int frequency,uint salt){
 float gain=1.-smoothstep(.2,.8,pixel*float(frequency));
 if(gain<=0.)return .5;
 return mix(.5,latticeNoise(p*float(frequency),soilAnchor*frequency,salt),gain);
}
float terrainBand(vec3 meters,float pixel,float cell,uint salt){
 float gain=1.-smoothstep(.2,.8,pixel/cell);
 if(gain<=0.)return .5;
 return mix(.5,terrainNoise(meters,cell,salt),gain);
}
// The columns have length three and are perpendicular. Rotate both
// the small offsets and the exact integer origin. A power-of-two
// lattice spacing keeps adjacent coordinate blocks on the same phase.
float rockBand(vec3 p,float pixel,float cell,uint salt){
 float gain=1.-smoothstep(.2,.8,3.*pixel/cell);
 if(gain<=0.)return .5;
 const mat3 turn=mat3(2.,-2.,1.,1.,2.,2.,-2.,-1.,2.);
 ivec3 origin=ivec3(turn*vec3(detailBlock))*int(8192./cell);
 return mix(.5,latticeNoise(turn*p/cell,origin,salt),gain);
}
// Drifts run along the prevailing wind, about (-2,0,3). The
// perpendicular axes change twice as fast. Transform the integer
// origin too so a new detail block keeps exactly the same phase.
float snowDrift(vec3 p,float pixel,float cell,uint salt){
 float gain=1.-smoothstep(.2,.8,8.*pixel/cell);
 if(gain<=0.)return .5;
 const mat3 turn=mat3(-2.,6.,0.,0.,0.,8.,3.,4.,0.);
 ivec3 origin=ivec3(turn*vec3(detailBlock))*int(8192./cell);
 return mix(.5,latticeNoise(turn*p/cell,origin,salt),gain);
}
// Trace a few seconds upstream. Fade between overlapping tracks before
// restarting either one so bends cannot stretch the foam indefinitely.
vec3 driftMaterial(vec3 p,float pixel,uint track){
 uint salt=track*2654435761u;
 return vec3(terrainBand(p,pixel,1.,734u^salt),terrainBand(p,pixel,.25,491u^salt),
             terrainBand(p,pixel,.0625,413u^salt));
}
// A short bow wave splits into two trails. The envelope stays with the
// boulder while the breakup pattern follows the advected river material.
float rockWake(vec2 flow,vec3 stream,float pixel){
 float white=0.;
 for(int i=0;i<wakeCount;i++){
  vec4 rock=wakeSources[i];
  vec2 p=(localPos.xy-rock.xy)/rock.z;
  float down=dot(flow,p),side=abs(dot(vec2(-flow.y,flow.x),p));
  if(down< -1.||down>6.||side>2.)continue;
  float width=.11+.055*max(0.,down)+pixel/rock.z;
  float rim=abs(length(vec2(side,min(0.,down)))-(.52+.14*down+.32*(stream.y-.5)));
  float arms=(1.-smoothstep(.0,width,rim))*(1.-smoothstep(.5,5.5,down));
  float eddy=(1.-smoothstep(.0,.68,side))*smoothstep(.32,.85,down)*(1.-smoothstep(1.,4.,down));
  float bubbles=smoothstep(.32,.66,dot(stream,vec3(.39,.4,.21)));
  white=max(white,rock.w*max(arms*(.32+.68*bubbles),eddy*bubbles*.82));
 }
 return white;
}
vec3 currentMaterial(vec3 p,vec3 velocity,float pixel){
 // Each track gets a new noise field only while its weight is zero.
 // Otherwise the two traces trade places and replay every four seconds.
 float cycle=seconds/8.;
 uint first=2u*uint(floor(cycle))+1u;
 uint second=2u*uint(floor(cycle+.5));
 float t=fract(cycle);
 float a=t-.5,b=fract(t+.5)-.5;
 return mix(driftMaterial(p-8.*velocity*a,pixel,first),driftMaterial(p-8.*velocity*b,pixel,second),
            smoothstep(0.,.5,abs(a)));
}
