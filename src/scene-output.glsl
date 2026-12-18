// Store scene radiance before the final display transform. The fallback
// packs the range 0–4 into eight bits with extra precision in shadows.
vec3 sceneOutput(vec3 c){
#ifdef LINEAR_HDR
 return max(c,vec3(0.));
#else
 return sqrt(clamp(c*.25,0.,1.));
#endif
}
