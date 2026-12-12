import {dot,hash} from './world.js';
import {relief} from './landing.js';
import {biomeClimate,classifyBiome,BIOMES} from './biomes.js';

const goldenAngle=Math.PI*(3-Math.sqrt(5));
export function findDestination(from,sun,seed,type,maxSamples=1536){
 if(!Object.values(BIOMES).includes(type)||type===BIOMES.sea)return null;
 let best=null,score=-Infinity;
 const offset=hash(81,-93,411,seed)*2*Math.PI;
 for(let i=0;i<maxSamples;i++){
  const y=1-2*(i+.5)/maxSamples,a=offset+i*goldenAngle,r=Math.sqrt(1-y*y);
  const direction=[r*Math.cos(a),y,r*Math.sin(a)];
  const h=relief(direction,seed);
  if(h<3)continue;
  const climate=biomeClimate(direction,h,seed);
  if(classifyBiome(h,climate.temperature,climate.moisture)!==type)continue;
  const light=dot(direction,sun);
  // Prefer sites in daylight near the current view, without declaring
  // rare high-latitude climates unavailable solely because of local night.
  const rank=.8*dot(direction,from)+.7*light+.3*Math.min(0,light);
  if(rank>score){best={direction,h,type,light};score=rank;}
 }
 return best;
}
