export const RADIUS = 6_371_000;
export const ORBIT_ALTITUDE = 50_000_000;
export const ATMOSPHERE_HEIGHT = 105_000;
export const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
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
export function flightAltitude(start,end,t) {
  // Move through scales continuously and slow down close to the ground.
  const ease=t*t*(3-2*t);
  return Math.exp(lerp(Math.log(start+1),Math.log(end+1),ease))-1;
}
