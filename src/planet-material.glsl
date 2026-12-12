float surfaceHeat(vec3 normal,float altitude){
 return clamp(1.05-abs(normal.y)*.92-max(0.,altitude)*.000105,0.,1.);
}
vec3 landAlbedo(vec3 normal,float h){
 float t=surfaceHeat(normal,h);
 float wet=fbm(normal,7.7,5,seed^753u);
 float coast=(1.-smoothstep(24.,94.,h))*smoothstep(.15,.43,t);
 float desert=smoothstep(.57,.74,t)*(1.-smoothstep(.33,.43,wet));
 float forest=smoothstep(.41,.54,wet)*smoothstep(.25,.42,t);
 float tropical=forest*smoothstep(.68,.81,t)*smoothstep(.47,.59,wet);
 float alpine=smoothstep(2300.,3800.,h);
 float tundra=(1.-smoothstep(.22,.31,t))*smoothstep(.1,.18,t);
 float snow=1.-smoothstep(.12,.20,t);
 vec3 c=mix(vec3(.107,.20,.067),vec3(.039,.124,.050),forest);
 c=mix(c,vec3(.026,.109,.043),tropical);
 c=mix(c,vec3(.30,.193,.105),desert);
 c=mix(c,vec3(.193,.155,.132),alpine);
 c=mix(c,vec3(.21,.247,.155),tundra);
 c=mix(c,vec3(.62,.73,.77),snow);
 return mix(c,vec3(.33,.264,.141),coast);
}
vec3 waterAlbedo(float h){
 return mix(vec3(.009,.031,.074),vec3(.021,.205,.251),exp(-max(0.,-h)/570.));
}
float worldDay(vec3 q,vec3 sun){
 return smoothstep(-.13,.14,dot(q,sun));
}
