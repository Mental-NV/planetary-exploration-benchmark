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
