import {localWaterLevel,basinForSeed,basinShape,riverCenter,riverHalfWidth} from './inland-water.js';
import {dot,hash} from './world.js';
import {relief,landingFrame,localDirection} from './landing.js';
import {biomeClimate,classifyBiome,BIOMES} from './biomes.js';

const goldenAngle=Math.PI*(3-Math.sqrt(5));
export function findDestination(from,sun,seed,type,maxSamples=1536,accept=null){
 if(!Object.values(BIOMES).includes(type)||type===BIOMES.sea)return null;
 let best=null,score=-Infinity;
 const offset=hash(81,-93,411,seed)*2*Math.PI;
 for(let i=0;i<maxSamples;i++){
  const y=1-2*(i+.5)/maxSamples,a=offset+i*goldenAngle,r=Math.sqrt(1-y*y);
  const direction=[r*Math.cos(a),y,r*Math.sin(a)];
  const h=relief(direction,seed);
  if(h<3||h<localWaterLevel(direction,basinForSeed(seed)))continue;
  const climate=biomeClimate(direction,h,seed);
  if(classifyBiome(h,climate.temperature,climate.moisture)!==type)continue;
  const light=dot(direction,sun);
  // Prefer sites in daylight near the current view, without declaring
  // rare high-latitude climates unavailable solely because of local night.
  const rank=.8*dot(direction,from)+.7*light+.3*Math.min(0,light);
  if(rank>score&&(!accept||accept(direction))){best={direction,h,type,light};score=rank;}
 }
 return best;
}

export const MOUNTAIN_SITE='Mountain range';

// Look for a traversable ledge with separated summits in the south-facing
// view, rather than choosing an arbitrary alpine coordinate or highest point.
export function findMountainVista(from,sun,seed){
 const candidates=[],offset=hash(81,-93,411,seed)*2*Math.PI;
 for(let i=0;i<896;i++){
  const y=1-2*(i+.5)/896,a=offset+i*goldenAngle,r=Math.sqrt(1-y*y);
  const d=[r*Math.cos(a),y,r*Math.sin(a)],h=relief(d,seed);
  if(h<2000||h>4200||Math.abs(y)>.77)continue;
  const light=dot(d,sun);
  candidates.push({d,h,light,rank:.45*dot(d,from)+.44*light});
 }
 candidates.sort((a,b)=>b.rank-a.rank);
 let best=null,high=-Infinity;
 for(const {d,h,light,rank} of candidates.slice(0,40)){
  const frame=landingFrame(d);
  const rise=[];
  for(const arc of [-.6,-.3,0,.3,.6]){
   let prominence=-Infinity;
   for(const radius of [1600,3200,5500,8500,11500]){
    const p=localDirection(frame,Math.sin(arc)*radius,-Math.cos(arc)*radius);
    prominence=Math.max(prominence,relief(p,seed)-h);
   }
   rise.push(prominence);
  }
  const peaks=rise.filter(r=>r>=230).length,maxRise=Math.max(...rise);
  const slope=Math.hypot(relief(localDirection(frame,8,0),seed)-h,relief(localDirection(frame,0,8),seed)-h)/8;
  const score=rank+maxRise*.0013+peaks*.23-slope*.9;
  if(maxRise>=290&&peaks>=2&&slope<.55&&score>high){
   best={direction:d,h,light,maxRise,peaks,slope,type:MOUNTAIN_SITE};
   high=score;
  }
 }
 return best;
}

export function lakeShore(seed){
 const b=basinForSeed(seed);
 if(!b)return null;
 let lo=0,hi=b.length*1.5;
 for(let i=0;i<18;i++){
  const middle=(lo+hi)/2;
  if(basinShape(localDirection(b,0,middle),b)<1)lo=middle;else hi=middle;
 }
 return localDirection(b,0,hi+150);
}

export function riverBank(seed){
 const b=basinForSeed(seed);
 if(!b)return null;
 const y=b.length*1.65;
 return localDirection(b,riverCenter(b,y)+riverHalfWidth(b,y)+220,y);
}

export function surfaceLabel(d,seed){
 const h=relief(d,seed),water=localWaterLevel(d,basinForSeed(seed));
 if(h<water)return water>0?'Inland water':'Ocean';
 const {temperature,moisture}=biomeClimate(d,h,seed);
 return classifyBiome(h,temperature,moisture);
}
