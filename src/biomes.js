import {bankMoisture} from './inland-water.js';
import {clamp,fbm} from './world.js';
export const BIOMES=Object.freeze({
 sea:'Ocean',coast:'Coastal',desert:'Desert',tropical:'Tropical forest',temperate:'Temperate forest',
 grass:'Grassland',alpine:'Alpine',tundra:'Tundra',ice:'Snow & ice'
});
export function biomeClimate(normal,elevation,seed){
 const temperature=clamp(1.05-Math.abs(normal[1])*.92-Math.max(0,elevation)*.000105,0,1);
 const moisture=clamp(fbm(normal,7.7,5,seed^753)+bankMoisture(normal,seed),0,1);
 return {temperature,moisture};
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
