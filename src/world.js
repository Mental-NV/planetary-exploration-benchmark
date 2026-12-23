export const RADIUS = 6_371_000;
export const ORBIT_ALTITUDE = 50_000_000;
export const ATMOSPHERE_HEIGHT = 105_000;
export const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
export const surfaceHeat = (d,h) => clamp(1.05-Math.abs(d[1])*.92-Math.max(0,h)*.000105,0,1);
export const lerp = (a,b,t) => a+(b-a)*t;
export const add = (a,b) => a.map((v,i)=>v+b[i]);
export const scale = (a,s) => a.map(v=>v*s);
export const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
export const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit = a => scale(a,1/(Math.hypot(...a)||1));
export const fromGeo = (lat,lon) => [Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)];
export const toGeo = ([x,y,z]) => [Math.atan2(y,Math.hypot(x,z)),Math.atan2(z,x)];
export function seedFromText(text) {
  let h=2166136261;
  for (const c of text) h=Math.imul(h^c.codePointAt(0),16777619);
  return h>>>0;
}
// Lattice-based 3D noise has no longitude seam or pole singularity.
// The same unsigned integer hash and interpolation are used by the GPU.
export function hash(x,y,z,seed) {
  let h=(Math.imul(x,0x8da6b343)^Math.imul(y,0xd8163841)^Math.imul(z,0xcb1ab31f)^seed)>>>0;
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>8)/16777216;
}
const fade=t=>t*t*(3-2*t);
export function noise([x,y,z],seed) {
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  const a=fade(x-i),b=fade(y-j),c=fade(z-k);
  const row=(dy,dz)=>lerp(hash(i,j+dy,k+dz,seed),hash(i+1,j+dy,k+dz,seed),a);
  return lerp(lerp(row(0,0),row(1,0),b),lerp(row(0,1),row(1,1),b),c);
}
export function fbm(direction,frequency,n,seed) {
  let total=0, amplitude=.5;
  for(let i=0;i<n;i++){ total+=amplitude*noise(scale(direction,frequency),seed); frequency*=2.035; amplitude*=.5; }
  return total;
}
export function elevation(d,seed) {
  const warp=add(d,scale([noise(scale(d,2.1),seed^123)-.5,noise(scale(d,2.1),seed^456)-.5,noise(scale(d,2.1),seed^789)-.5],.26));
  const continent=(fbm(warp,2.75,5,seed)-.467)*18_000;
  const mountains=clamp(continent/1200,0,1)*((1-Math.abs(2*noise(scale(d,36),seed^77)-1))**4)*3600;
  return continent+mountains;
}
// Sample the terrain before placing lakes or cutting river valleys.
export function naturalRelief(d,seed){
 // Small amplitudes don't affect orbital construction, but the same seed
 // still controls each spatial band. Coordinates remain planet-fixed.
 const macro=elevation(d,seed),land=clamp(macro/490,0,1);
 const ridge=1-Math.abs(2*noise(scale(d,327),seed^685)-1);
 const valleys=fbm(d,720,5,seed^468)-.48;
 const foothills=fbm(d,3900,5,seed^572)-.47;
 // Sharpen ridges only in existing high country. The coordinates are
 // planet-fixed and the lower-elevation coastline is left unchanged.
 const weight=clamp((macro-1900)/1500,0,1);
 let range=0;
 if(weight>0){
  const bend=(noise(scale(d,430),seed^7401)-.5)*.0034;
  const q=[(d[0]+bend)*1390,d[1]*520,(d[2]-bend)*1580];
  const spine=1-Math.abs(2*noise(q,seed^8093)-1);
  const gullies=1-Math.abs(2*noise(q.map(v=>v*3.1),seed^7129)-1);
  range=weight*weight*((spine**3-.18)*1160+(gullies**2-.32)*199);
 }
 return macro+range+land*(ridge**3*440+valleys*740+foothills*123)
     +(fbm(d,8400,5,seed^317)-.48)*55
     +(fbm(d,290000,4,seed^201)-.47)*1.3;
}
export function flightAltitude(start,end,t) {
  // Move through scales continuously and slow down close to the ground.
  const ease=t*t*(3-2*t);
  return Math.exp(lerp(Math.log(start+1),Math.log(end+1),ease))-1;
}
