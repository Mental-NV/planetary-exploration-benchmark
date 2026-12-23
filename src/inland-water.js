import {RADIUS,add,clamp,cross,dot,elevation,fromGeo,hash,lerp,naturalRelief,noise,scale,surfaceHeat,unit} from './world.js';

export const WORLD_VERSION='aster-3.13';
const cache=new Map();
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const JUNCTION=-42000;
export function watershedDirection(b,x,y){
 // Inverse orthographic projection. A station keeps its exact coordinates
 // even eighty kilometres away from the lake.
 return add(scale(b.d,Math.sqrt(1-(x*x+y*y)/RADIUS**2)),
  add(scale(b.east,x/RADIUS),scale(b.north,y/RADIUS)));
}

// Find moderate uplands draining to an actual stretch of ocean. Test the
// downstream slope before cutting a valley. Fit two disjoint local frames.
function outlets(seed){
 const sites=[],center=fromGeo(.31,.53),golden=Math.PI*(3-Math.sqrt(5));
 const phase=hash(2,7,10,seed)*2*Math.PI;
 for(let k=0;k<4096;k++){
  const y=1-2*(k+.5)/4096,r=Math.sqrt(1-y*y),a=golden*k+phase;
  const d=[r*Math.cos(a),y,r*Math.sin(a)],h=elevation(d,seed);
  if(h<320||h>1500||Math.abs(y)>.92)continue;
  const e=unit(cross([0,1,0],d)),n=cross(d,e);
  for(let i=0;i<8;i++){
   const theta=i*Math.PI/4;
   const north=add(scale(e,Math.sin(theta)),scale(n,Math.cos(theta)));
   const frame={d,east:cross(north,d),north};
   const at=km=>elevation(watershedDirection(frame,0,-km*1000),seed);
   if(at(84)>-125||at(90)>-120||at(54)<30||at(25)<120)continue;
   const rank=dot(center,d)+.9*dot(d,[.271,.739,.617])-.0003*(Math.abs(at(72))+Math.abs(at(40)-h*.6));
   sites.push({...frame,level:Math.max(300,h-36),rank});
  }
 }
 sites.sort((a,b)=>b.rank-a.rank);
 const one=sites[0],two=sites.find(s=>dot(s.d,one.d)<.98);
 return [one,two].filter(Boolean);
}

// Accumulate relative runoff upstream to downstream. Each node has at
// most one successor and the supplied order must be topological.
export function drainage(id){
 const nodes=[
  ['head','lake',3],['lake','spill',1],['spill','junction',1],
  ['fork','junction',2],['junction','mouth',0],['mouth',null,1]
 ];
 const flow=new Map();
 return nodes.map(([key,next,rain])=>{
  const amount=rain+(flow.get(key)??0);
  if(next)flow.set(next,(flow.get(next)??0)+amount);
  return {id:id+'/'+key,next:next&&id+'/'+next,flow:amount};
 });
}
// Compare the valley sides just beyond the channel carve. A water level
// above both sides would force a narrow ridge of fill under the river.
function valleySide(b,x,y,w){
 const side=k=>naturalRelief(watershedDirection(b,x+k*w,y),b.seed);
 return Math.max(side(-3.5),side(3.5));
}
function forkCost(b,forkSide){
 const site={...b,forkSide};
 let cost=0;
 for(let y=JUNCTION;y<=-24000;y+=500){
  const limit=valleySide(b,forkCenter(site,y),y,b.fork);
  cost+=Math.max(0,riverSurface(b,y)-limit)**2;
 }
 return cost;
}
// Follow the bent channel to the first cross-section open to the sea.
// The same samples also constrain the water profile below the valley sides.
function fitOutlet(b,seed){
 const floor=y=>{
  const x=riverCenter(b,y),w=riverHalfWidth(b,y);
  const at=dx=>naturalRelief(watershedDirection(b,x+dx,y),seed);
  return Math.min(at(-w),at(0),at(w));
 };
 let mouth=JUNCTION;
 while(mouth> -84000&&floor(mouth)>0)mouth-=100;
 // Eight reaches from sea to spillway, shared with the orbital shader.
 // Bound each downstream station by its upstream neighbor, including flats.
 const stages=new Float32Array(9);
 const sides=y=>valleySide(b,riverCenter(b,y),y,riverHalfWidth(b,y));
 // Seat the lake low enough that its outlet drains into a valley. The
 // first half-reach has little gradient beside the level spillway.
 const spill=-1.3*b.length;
 let level=b.level;
 for(let i=0;i<=8;i++){
  const y=lerp(spill,mouth,i/128);
  level=Math.min(level,sides(y)-4);
 }
 stages[8]=Math.max(80,level);
 for(let i=7;i>0;i--){
  const t=i/8,y=lerp(mouth,spill,t);
  const limit=Math.min(floor(y),sides(y-b.trunk),sides(y),sides(y+b.trunk));
  stages[i]=Math.min(stages[i+1],stages[8]*t,Math.max(i,limit-4));
 }
 // Equal station spacing lets us express the Hermite tangents in metres
 // per reach. The harmonic mean preserves monotonicity and flat pools.
 const tangents=new Float32Array(9);
 for(let i=1;i<8;i++){
  const a=stages[i]-stages[i-1],c=stages[i+1]-stages[i];
  if(a>0&&c>0)tangents[i]=2*a*c/(a+c);
 }
 const site={...b,level:stages[8],mouth,stages,tangents};
 site.forkSide=forkCost(site,1)<=forkCost(site,-1)?1:-1;
 return site;
}
export function basinForSeed(seed){
 if(cache.has(seed))return cache.get(seed);
 const catchments=outlets(seed).map((site,i)=>{
  const id=i?'Vale':'Reed',graph=drainage(id);
  const fitted=fitOutlet({...site,id,graph,seed,width:14500+8500*hash(11+i,7,19,seed),
   length:9500+7000*hash(7+i,11,23,seed),depth:83+35*hash(3+i,17,29,seed),
   trunk:420*Math.sqrt(graph[2].flow),fork:420*Math.sqrt(graph[3].flow),
   estuary:420*Math.sqrt(graph[5].flow),junction:JUNCTION},seed);
  const temperature=surfaceHeat(fitted.d,fitted.level);
  const glaciation=1-smooth((temperature-.33)/.09);
  const terminus=90+1870*smooth((temperature-.19)/.17);
  return {...fitted,glaciation,terminus};
 });
 const state=catchments[0]??null;
 if(state)state.secondary=catchments[1]??null;
 if(cache.size>=8)cache.delete(cache.keys().next().value);
 cache.set(seed,state);return state;
}
function basinAt(d,b){
 if(b&&dot(d,b.d)>.99988)return b;
 if(b?.secondary&&dot(d,b.secondary.d)>.99988)return b.secondary;
 return null;
}
export function basinShape(d,b){
 if(!b||dot(d,b.d)<.99996)return 3;
 const x=dot(d,b.east)*RADIUS/b.width,y=dot(d,b.north)*RADIUS/b.length;
 return Math.hypot(x+.14*Math.sin(2.6*y),y+.12*Math.sin(3.2*x))+.052*Math.sin(x*5.3+y*3.7)+.035*Math.sin(y*6.7-x*3.7);
}
function inletAxis(b,y){
 return b.width*.48+1550*Math.sin((y-b.length*.55)/2700)+660*Math.sin(y/1450);
}
export function riverCenter(b,y){
 if(y<0)return 1650*Math.sin(y/5200)+740*Math.sin(y/2100);
 const axis=inletAxis(b,y),s=y-2.4*b.length;
 if(s<=-2350)return axis;
 const bend=(145*Math.sin(s/387)+45*Math.sin(s/137))*(1-smooth((s-b.glaciation*b.terminus+600)/600));
 return lerp(axis,glacierCenter(b,s)+bend,smooth((s+2350)/2350));
}
// Preserve the broad valley shoulders as the stream narrows uphill.
function valleyWidth(b,y){
 if(y<0)return lerp(b.trunk,b.estuary,smooth((JUNCTION+3000-y)/6000));
 return lerp(1380,960,clamp((y-b.length*.7)/(b.length*1.6),0,1));
}
export function riverHalfWidth(b,y){
 const valley=valleyWidth(b,y);
 if(y<=1.85*b.length)return valley;
 const stream=94+24*Math.sin(y/544)+13*Math.sin(y/183);
 return lerp(valley,stream,smooth((y/b.length-1.85)/.55));
}
// Distance upstream from the spring, in metres. Broaden towards the
// accumulation zone, then merge with the snowfield under the headwall.
export function glacierCenter(b,s){
 return lerp(inletAxis(b,2.4*b.length),.48*b.width,smooth(s/4900))+225*Math.sin(s/790);
}
export function glacierCover(d,primary){
 const b=basinAt(d,primary);
 if(!b?.glaciation)return 0;
 const s=dot(d,b.north)*RADIUS-2.4*b.length;
 if(s<=b.terminus||s>=7500)return 0;
 const width=720+1780*smooth(s/5400);
 const x=dot(d,b.east)*RADIUS;
 const across=(x-glacierCenter(b,s))/width;
 const toe=Math.max(0,1-(s-b.terminus)/810);
 const lobes=noise([x/420,s/470,11],b.seed^1710)-.5;
 const edge=Math.hypot(across,toe)+.085*Math.sin(5.2*across+s/220)+.28*lobes;
 return b.glaciation*(1-smooth((edge-.64)/.36))
  *smooth((s-b.terminus)/200)*(1-smooth((s-5400)/2100));
}
function valleyStage(b,y){
 return b.level+Math.max(0,y-b.length*1.3)*.008;
}
export function riverSurface(b,y){
 if(y>2.4*b.length){
  const rise=Math.min(y-2.4*b.length,b.glaciation*b.terminus);
  return valleyStage(b,y)+.00004*rise*rise;
 }
 if(y>=-b.length*1.3)return valleyStage(b,y);
 const t=8*clamp((y-b.mouth)/(-b.length*1.3-b.mouth),0,1);
 const i=Math.min(7,Math.floor(t)),u=t-i;
 const rise=b.stages[i+1]-b.stages[i],a=b.tangents[i],c=b.tangents[i+1];
 return b.stages[i]+u*(a+u*(3*rise-2*a-c+u*(a+c-2*rise)));
}
// Initial ray estimate only. A station's level extends beyond the banks
// here so a ray can approach the water from the dry side.
export function regionalWaterLevel(d,primary){
 const b=basinAt(d,primary);
 return b?riverSurface(b,dot(d,b.north)*RADIUS):0;
}
// Keep the orbital surface continuous across raised banks. Fade it out
// over the dry shoulders before reaching the end of the channel profile.
// Only localWaterLevel decides whether a destination is actually wet.
export function orbitalDatum(d,primary){
 const b=basinAt(d,primary);
 if(!b)return 0;
 const lake=(basinShape(d,b)-1)*b.depth;
 const channel=(riverProfile(d,b)?.shape??2.5)*24;
 return riverSurface(b,dot(d,b.north)*RADIUS)*(1-smooth(Math.min(lake,channel)/60));
}
export function forkCenter(b,y){
 const distance=Math.max(0,y-JUNCTION);
 return riverCenter(b,y)+b.forkSide*(.78*distance+460*Math.sin(distance/1800));
}
function riverProfile(d,b){
 const x=dot(d,b.east)*RADIUS,y=dot(d,b.north)*RADIUS;
 const beyond=y-2.4*b.length-b.glaciation*b.terminus;
 if(y<b.mouth-12000||beyond>1200||Math.abs(y)<b.length*.45)return null;
 const width=riverHalfWidth(b,y),across=x-riverCenter(b,y);
 // Let the dry profile merge into the cirque within 1,200 m of the toe.
 const end=Math.max(0,beyond+width)+Math.max(0,beyond)**2/1200;
 let shape=Math.max((Math.hypot(across,end)-width)/valleyWidth(b,y),(b.length*.55-Math.abs(y))/1200);
 if(y>=JUNCTION&&y< -22000){
  const tip=Math.max(0,(y+24000)/b.fork);
  shape=Math.min(shape,Math.hypot((x-forkCenter(b,y))/b.fork,tip)-1);
 }
 if(shape>=2.5)return null;
 return {shape,surface:riverSurface(b,y),ocean:smooth((b.mouth-4000-y)/8000),
  bankRaise:smooth((y-b.mouth)/600)};
}
// A broad glacial trough with an open downstream end and a rounded
// headwall. Keep the low-frequency axis smoother than the stream bends.
function headwaterRelief(d,b,base){
 if(!b.glaciation||base<=200)return base;
 const y=dot(d,b.north)*RADIUS;
 if(y<b.length*.55)return base;
 const x=dot(d,b.east)*RADIUS,head=2.4*b.length;
 const axis=.48*b.width+680*Math.sin((y-b.length*.55)/2700);
 const bend=noise(scale(d,680),b.seed^561)-.5;
 const r=Math.hypot((x-axis+1500*bend)/7100,Math.max(0,y-head+1600)/7900);
 if(r>=3.6)return base;
 const strength=b.glaciation*smooth((base-200)/270)*smooth((y/b.length-.55)/1.2)*(1-smooth((r-1.24)/2.36));
 const ridge=1-Math.abs(2*noise(scale(d,1520),b.seed^841)-1);
 const spur=1-Math.abs(2*noise(scale(d,4980),b.seed^467)-1);
 const wall=smooth((r-.32)/.78);
 const crags=noise(scale(d,14700),b.seed^477)-.5;
 const rock=1300+1590*ridge**3+475*spur**2+490*bend+270*crags;
 const stage=valleyStage(b,y);
 const floor=stage+58+.22*Math.abs(base-stage)+430*smooth((y-head+1600)/7300);
 const ice=y>head?glacierCover(d,b)*smooth((base-200)/270):0;
 return lerp(base,floor+wall*rock,strength)+ice*(82+38*crags+18*spur);
}
export function basinBed(d,primary,base){
 const b=basinAt(d,primary);
 if(!b)return base;
 base=headwaterRelief(d,b,base);
 const shape=basinShape(d,b);
 let result=base;
 if(shape<1.55){
  const bowl=b.level+b.depth*(shape-1);
  result=lerp(bowl,base,smooth((shape-1.11)/.44));
 }
 const r=riverProfile(d,b);
 if(!r||shape<.9)return result;
 const channel=r.surface+r.shape*24;
 // Let the channel deepen the lake, but never raise its bed. Ramp bank
 // support up over the dry rim before blending into the valley sides.
 const support=r.bankRaise*smooth(r.shape+1)*smooth(result/10)*smooth((shape-1)/.11);
 const profile=Math.min(channel,result)+Math.max(0,channel-result)*support;
 const bed=lerp(profile,result,smooth((r.shape-.2)/2.3));
 return lerp(result,bed,smooth((shape-.9)/.1)*(1-r.ocean));
}
export function waterlineFor(d,primary,h){
 const b=basinAt(d,primary);
 if(!b)return h;
 const shape=basinShape(d,b);
 let line=shape<1.66?lerp((shape-1)*b.depth,h,smooth((shape-1.35)/.31)):h;
 const r=riverProfile(d,b);
 if(r)line=Math.min(line,lerp(r.shape*24,h,smooth((r.shape-.23)/.67)));
 return line;
}
export function localWaterLevel(d,primary){
 const b=basinAt(d,primary);
 if(!b)return 0;
 if(basinShape(d,b)<1)return b.level;
 const r=riverProfile(d,b);
 return r&&r.shape<0?r.surface:0;
}
// Only a shallow, moving reach can support an emergent river rock.
// Keep lake shelves, surf and the open sea clear.
export function riverRockDepth(d,primary,bed){
 const b=basinAt(d,primary);
 if(!b||basinShape(d,b)<1.15)return 0;
 const r=riverProfile(d,b);
 if(!r||r.shape>=0||r.surface<5)return 0;
 const depth=r.surface-bed;
 return depth>=.12&&depth<=.80?depth:0;
}
export function bankMoisture(d,seed){
 const b=basinAt(d,basinForSeed(seed));
 if(!b)return 0;
 const lake=(basinShape(d,b)-1)*7,r=riverProfile(d,b);
 return .16*(1-smooth(Math.min(lake,r?.shape??3)/2.5));
}

// Bind the same two planet-fixed frames to the analytic and mesh passes.
export function waterUniforms(gl,program){
 const fields=['center','east','north','lake','widths','stages[0]','glacier','tangents[0]','forkSide'];
 const slots=[0,1].map(i=>fields.map(k=>gl.getUniformLocation(program,'basins['+i+'].'+k)));
 let loaded;
 return seed=>{
  if(seed===loaded)return;
  const b=basinForSeed(seed);
  [b,b?.secondary].forEach((site,i)=>{
   const [center,east,north,lake,widths,stages,glacier,tangents,forkSide]=slots[i];
   if(!site){gl.uniform4f(lake,0,0,0,0);return;}
   gl.uniform3fv(center,site.d);gl.uniform3fv(east,site.east);gl.uniform3fv(north,site.north);
   gl.uniform4f(lake,site.width,site.length,site.depth,site.level);
   gl.uniform4f(widths,site.trunk,site.fork,site.estuary,site.mouth);
   gl.uniform1f(forkSide,site.forkSide);
   gl.uniform1fv(stages,site.stages);
   gl.uniform1fv(tangents,site.tangents);
   gl.uniform3f(glacier,site.glaciation,site.terminus,riverCenter(site,2.4*site.length));
  });
  loaded=seed;
 };
}
