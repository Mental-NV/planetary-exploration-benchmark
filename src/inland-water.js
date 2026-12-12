import {RADIUS,add,clamp,cross,dot,elevation,fromGeo,hash,lerp,scale,unit} from './world.js';

const cache=new Map();
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function basinForSeed(seed){
 if(cache.has(seed))return cache.get(seed);
 // Select a moderate-elevation inland location close to the default hemisphere.
 // This is a deliberately bounded scenic basin, not a drainage simulation.
 let best=null,score=-Infinity;
 const center=fromGeo(.31,.53),golden=Math.PI*(3-Math.sqrt(5));
 for(let k=0;k<256;k++){
  const y=1-2*(k+.5)/256,r=Math.sqrt(1-y*y),a=golden*k+hash(2,7,10,seed)*6.28318530718;
  const d=[r*Math.cos(a),y,r*Math.sin(a)],h=elevation(d,seed);
  if(h<450||h>4200||Math.abs(y)>.92)continue;
  const east=unit(cross([0,1,0],d)),north=unit(cross(d,east));
  const neighbors=[east,north].flatMap(v=>[-1,1].map(s=>elevation(unit(add(d,scale(v,s*.008))),seed)));
  if(Math.min(...neighbors)<320)continue;
  const rank=dot(center,d)-.00013*(Math.max(h,...neighbors)-Math.min(h,...neighbors));
  if(rank>score){best={d,east,north,level:Math.max(300,h-36)};score=rank;}
 }
 const state=best?{...best,width:14500+8500*hash(11,7,19,seed),length:9500+7000*hash(7,11,23,seed),depth:83+35*hash(3,17,29,seed)}:null;
 if(cache.size>=8)cache.delete(cache.keys().next().value);
 cache.set(seed,state);return state;
}
// Shared analytically with the orbit renderer. Tangent axes don't depend on
// the active terrain patch or the geographic longitude wrapping convention.
export function basinShape(d,b){
 if(!b||dot(d,b.d)<.99996)return 3;
 const x=dot(d,b.east)*RADIUS/b.width,y=dot(d,b.north)*RADIUS/b.length;
 return Math.hypot(x+.14*Math.sin(2.6*y),y+.12*Math.sin(3.2*x))+.052*Math.sin(x*5.3+y*3.7)+.035*Math.sin(y*6.7-x*3.7);
}

// A single engineered catchment, not a drainage simulation. Distances are
// projected onto the lake's planet-fixed basis and reused in the shader.
export function riverCenter(b,y){
 return b.width*.48+1550*Math.sin((y-b.length*.55)/2700)+660*Math.sin(y/1450);
}
export function riverHalfWidth(b,y){
 return lerp(1380,960,clamp((y-b.length*.7)/(b.length*1.6),0,1));
}
export function riverSurface(b,y){
 return b.level+Math.max(0,y-b.length*1.3)*.008;
}
function riverProfile(d,b){
 if(!b||dot(d,b.d)<.99996)return null;
 const x=dot(d,b.east)*RADIUS,y=dot(d,b.north)*RADIUS;
 if(y<b.length*.45||y>b.length*2.52||Math.abs(x-b.width*.48)>5300)return null;
 const width=riverHalfWidth(b,y), cross=(x-riverCenter(b,y))/width;
 const end=Math.max(0,(y-b.length*2.4+width)/width);
 const shape=Math.max(Math.hypot(cross,end)-1,(b.length*.55-y)/1200);
 if(shape>=.9)return null;
 return {shape,surface:riverSurface(b,y)};
}
export function basinBed(d,b,base){
 const shape=basinShape(d,b);
 let result=base;
 if(shape<1.55){
  const bowl=b.level+b.depth*(shape-1);
  result=lerp(bowl,base,smooth((shape-1.11)/.44));
 }
 const r=riverProfile(d,b);
 if(!r||shape<.9)return result;
 const channel=r.surface+r.shape*24;
 const bed=lerp(channel,result,smooth((r.shape-.2)/.7));
 // Merge only where the lake still supplies a continuous common water plane.
 return lerp(result,bed,smooth((shape-.9)/.1));
}
export function waterlineFor(d,b,h){
 const shape=basinShape(d,b);
 let line=shape<1.66?lerp((shape-1)*b.depth,h,smooth((shape-1.35)/.31)):h;
 const r=riverProfile(d,b);
 if(r)line=Math.min(line,lerp(r.shape*24,h,smooth((r.shape-.23)/.67)));
 return line;
}
export function localWaterLevel(d,b){
 if(basinShape(d,b)<1)return b.level;
 const r=riverProfile(d,b);
 return r&&r.shape<0?r.surface:0;
}
