// The sky reflection uses RGB. Its spare alpha channel holds two 320 x 160
// shadow maps, one per cloud shell. A line parallel to the Sun projects to
// one texel regardless of the receiver's height. Snap the origin in that
// plane to keep the sampling lattice fixed during translation and rebases.
export const SKY_WIDTH=640,SKY_HEIGHT=160;
export const cloudLayers=`
const float cloudInner=1.0002354;
const vec2 shadowRadii=1.+vec2(2750.,4700.)/6371000.;
vec2 cloudExit(vec3 p,vec3 ray){
 float b=dot(p,ray);
 vec2 c=dot(p,p)-shadowRadii*shadowRadii;
 return sqrt(max(vec2(0.),b*b-c))-b;
}
// Each sample represents an extended layer. A peak that reaches the
// sample receives only the fraction still ahead of it on the light ray.
vec2 layerWeight(vec2 exits){
 return smoothstep(vec2(0.),vec2(450./6371000.),exits);
}
`;
export const cloudGrid=`
const vec2 shadowCells=vec2(${SKY_WIDTH/2}.,${SKY_HEIGHT}.);
const float shadowStep=48.;
mat3 sunPlane(vec3 star){
 vec3 u=normalize(cross(vec3(0.,1.,0.),star));
 return mat3(u,cross(star,u),star);
}
vec2 shadowOffset(vec3 eye,mat3 axes){
 return fract((eye*axes).xy*(6371000./shadowStep)+.5)-.5;
}
`;

export const cloudReceiver=cloudGrid+`
uniform sampler2D reflectedSky;
vec2 shadowUV(vec3 camera,vec3 sun,vec3 relativeWorld){
 mat3 axes=sunPlane(sun);
 return .5+((relativeWorld*axes).xy/shadowStep+shadowOffset(camera,axes))/shadowCells;
}
float cloudMap(vec2 uv,vec3 receiver,vec3 star){
 if(dot(receiver,star)<=0.)return 0.;
 // Use the same intersection as the direct calculation at mountain rims.
 vec2 weight=layerWeight(cloudExit(receiver,star));
 vec2 p=vec2(.5*uv.x,uv.y);
 float low=textureLod(reflectedSky,p,0.).a;
 float high=textureLod(reflectedSky,p+vec2(.5,0.),0.).a;
 return 1.-(1.-low*weight.x)*(1.-high*weight.y);
}
`;
