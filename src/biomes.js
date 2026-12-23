import {bankMoisture,basinForSeed,glacierCover} from './inland-water.js';
import {clamp,fbm,noise,scale,add,surfaceHeat} from './world.js';
export const BIOMES=Object.freeze({
 sea:'Ocean',coast:'Coastal',desert:'Desert',tropical:'Tropical forest',temperate:'Temperate forest',
 grass:'Grassland',alpine:'Alpine',tundra:'Tundra',ice:'Snow & ice'
});
// The cloud shader offsets its sampling coordinates in the opposite
// direction. Project this flow onto the local tangent plane for trees.
export const PREVAILING_WIND=[-.21,0,.29];
// Sample the same ridge field as continental elevation on either side
// of a site along the prevailing wind. Rising air moistens the windward
// slope while descending air dries the lee.
export function ridgeMoisture(normal,h,seed){
 if(h<=1200)return 0;
 const p=scale(normal,36),offset=scale(PREVAILING_WIND,-.3);
 const ridge=v=>(1-Math.abs(2*noise(v,seed^77)-1))**4;
 return .22*clamp((h-1200)/1000,0,1)*(ridge(add(p,scale(offset,-1)))-ridge(add(p,offset)));
}
export function biomeClimate(normal,elevation,seed){
 const ice=elevation>200?glacierCover(normal,basinForSeed(seed))*clamp((elevation-200)/270,0,1):0;
 const temperature=surfaceHeat(normal,elevation)*(1-ice);
 const moisture=clamp(fbm(normal,7.7,5,seed^753)+bankMoisture(normal,seed)+ridgeMoisture(normal,elevation,seed),0,1);
 return {temperature,moisture,ice};
}
export function classifyBiome(elevation,temperature,moisture){
 if(elevation < 0)return BIOMES.sea;
 if(temperature < .16)return BIOMES.ice;
 if(temperature < .26)return BIOMES.tundra;
 if(elevation < 58)return BIOMES.coast;
 if(elevation > 2700)return BIOMES.alpine;
 if(temperature > .63 && moisture < .35)return BIOMES.desert;
 if(temperature > .70 && moisture > .53)return BIOMES.tropical;
 if(moisture > .47)return BIOMES.temperate;
 return BIOMES.grass;
}
